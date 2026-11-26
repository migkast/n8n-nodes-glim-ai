const assert = require('node:assert/strict')
const { test } = require('node:test')
const workflow = require('../examples/weekly-client-briefs.json')

test('example imports as an inactive workflow without saved credentials or customer data', () => {
  assert.equal(workflow.active, false)
  assert.deepEqual(workflow.pinData, {})
  assert.equal(workflow.settings.timezone, 'Europe/Lisbon')
  for (const node of workflow.nodes) {
    assert.equal(node.credentials, undefined)
    assert.equal(node.webhookId, undefined)
  }
})

test('every example connection references an existing node', () => {
  const names = new Set(workflow.nodes.map((node) => node.name))
  assert.equal(names.size, workflow.nodes.length)
  for (const [from, connections] of Object.entries(workflow.connections)) {
    assert.ok(names.has(from))
    for (const output of connections.main) for (const edge of output) assert.ok(names.has(edge.node))
  }
})

test('example passes each project ID into its brief and uses supported node operations', () => {
  const glim = workflow.nodes.filter((node) => node.type === 'n8n-nodes-glim-ai.glimAi')
  assert.equal(glim.length, 2)
  assert.deepEqual(glim.map((node) => node.parameters.resource), ['project', 'clientBrief'])
  assert.equal(glim[1].parameters.projectId, '={{ $json.id }}')
  assert.equal(glim[1].parameters.timeframe, '30d')
})
