const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { Client } = require('@elastic/elasticsearch');
const ElasticTools = require('../index');

async function main() {
    const client = new Client({ node: process.env.ELASTICSEARCH_URL || 'http://127.0.0.1:19200' });
    const tools = new ElasticTools(console, client);
    const prefix = `elastic-tools-smoke-${randomBytes(8).toString('hex')}`;
    const oldIndex = `${prefix}_old`;
    const activeIndex = `${prefix}_active`;
    const mapping = { mappings: { properties: { count: { type: 'integer' } } } };
    const settings = { settings: { number_of_shards: 1, number_of_replicas: 0 } };

    try {
        const info = await client.info();
        assert.equal(info.version.number, '8.19.24');
        console.log(`Node ${process.version}; Elasticsearch ${info.version.number}`);

        assert.deepEqual(await tools.getIndicesForAlias(prefix), []);
        await tools.createIndex(oldIndex, mapping, settings);
        await tools.createIndex(activeIndex, mapping, settings);
        await tools.indexDocument(activeIndex, '1', { count: 1 });
        assert.equal((await client.get({ index: activeIndex, id: '1' }))._source.count, 1);

        const bulk = await tools.indexDocumentBulk(activeIndex, [
            ['1', { count: 2 }],
            ['2', { count: 3 }],
            ['3', { count: 'not-an-integer' }]
        ]);
        assert.deepEqual(bulk.created, ['2']);
        assert.deepEqual(bulk.updated, ['1']);
        assert.equal(bulk.errors.length, 1);
        assert.equal(bulk.errors[0].id, '3');
        assert.ok(bulk.errors[0].error);

        await tools.optimizeIndex(activeIndex);
        await tools.setAliasToSingleIndex(prefix, oldIndex);
        assert.deepEqual(await tools.getIndicesForAlias(prefix), [oldIndex]);
        await tools.setAliasToSingleIndex(prefix, activeIndex);
        assert.deepEqual(await tools.getIndicesForAlias(prefix), [activeIndex]);
        const indices = await tools.getIndicesOlderThan(prefix, Date.now() + 60000);
        assert.deepEqual(new Set(indices), new Set([oldIndex, activeIndex]));

        await tools.cleanupOldIndices(prefix, -1);
        assert.equal(await client.indices.exists({ index: oldIndex }), false);
        assert.equal(await client.indices.exists({ index: activeIndex }), true);
        assert.deepEqual(await tools.getIndicesForAlias(prefix), [activeIndex]);
        await tools.deleteIndex(activeIndex);
        assert.equal(await client.indices.exists({ index: activeIndex }), false);
        console.log('Integration smoke test passed');
    } finally {
        try {
            await client.indices.delete({ index: [oldIndex, activeIndex], ignore_unavailable: true });
        } finally {
            await client.close();
        }
    }
}

main().catch(err => {
    console.error(err);
    process.exitCode = 1;
});
