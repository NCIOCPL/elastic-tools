# elastic-tools
Node Library of Common Elasticsearch Helper functions used across various loaders and tools.

## Compatibility

Version 4 is a breaking upgrade to the Elasticsearch 8.x client; it no longer
supports the 7.x client. It requires Node.js >=24 <25 and npm >=11 <12.
The helper has been tested with Elasticsearch 8.19.24 and JavaScript client
8.19.2.

Install the tested implementation by its immutable commit:

```sh
npm install 'git+https://github.com/NCIOCPL/elastic-tools.git#11eec7d3c82084f3cc65044ddbdcd818f59e8140'
```

`cleanupOldIndices` does not implement `minIndexesToKeep`; passing that
argument does not guarantee a minimum number of retained indices. Indices
currently attached to the alias are excluded from cleanup.

## Integration smoke test

With Docker, Node 24, and npm 11 installed, run the following from the
repository root. The disposable server has security disabled and is bound
only to localhost; do not use this configuration for production.

```sh
npm ci
docker run -d --name elastic-tools-smoke -p 127.0.0.1:19200:9200 \
  -e discovery.type=single-node -e xpack.security.enabled=false \
  -e ES_JAVA_OPTS='-Xms512m -Xmx512m' \
  docker.elastic.co/elasticsearch/elasticsearch-wolfi:8.19.24
until curl -fsS http://127.0.0.1:19200/ >/dev/null; do sleep 2; done
node scripts/integration-smoke.js
docker rm -f elastic-tools-smoke
```

The smoke test creates uniquely named indices and deletes them on completion.
It exercises index creation, individual and bulk writes (including a partial
failure), force merge, alias replacement, settings lookup, cleanup, and deletion.
It was run with Node v24.22.1, npm 11.19.1, client 8.19.2, and server
8.19.24, including from the installed commit above.
