module.exports = {
	nodes: [
		require('./dist/nodes/OtelCollector/OtelCollector.node.js').OtelCollector,
	],
	credentials: [
		require('./dist/credentials/OtelCollectorApi.credentials.js').OtelCollectorApi,
	],
};

