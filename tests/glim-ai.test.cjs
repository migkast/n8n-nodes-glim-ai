const assert = require('node:assert/strict')
const { test } = require('node:test')
const { GlimAi } = require('../dist/nodes/GlimAi/GlimAi.node.js')
const { GlimAiApi } = require('../dist/credentials/GlimAiApi.credentials.js')

const projectId = '11111111-1111-4111-8111-111111111111'

function context(parameters, response = { data: { id: 'saved-report' } }, keepGoing = false) {
  const requests = []
  const inputs = Array.isArray(parameters) ? parameters : [parameters]
  return {
    requests,
    getInputData: () => inputs.map(() => ({ json: {} })),
    getNode: () => ({ name: 'Glim AI', type: 'n8n-nodes-glim-ai.glimAi', typeVersion: 1, position: [0, 0], parameters: {} }),
    getNodeParameter: (name, i) => {
      assert.ok(Object.hasOwn(inputs[i], name), `Unexpected parameter ${name}`)
      return inputs[i][name]
    },
    continueOnFail: () => keepGoing,
    helpers: {
      httpRequestWithAuthentication: async (credentialType, request) => {
        requests.push({ credentialType, ...request })
        if (response instanceof Error) throw response
        return response
      },
    },
  }
}

for (const [name, parameters, path, qs] of [
  ['projects', { resource: 'project', operation: 'getMany' }, '/projects', {}],
  ['account', { resource: 'account', operation: 'get', projectId }, '/account-status', { projectId }],
  ['latest summary', { resource: 'report', operation: 'getLatest', projectId, simplify: true }, '/reports/latest', { projectId, source: 'main', view: 'summary', answer_detail: 'summary', raw_results_limit: 10 }],
  ['report by ID', { resource: 'report', operation: 'get', reportId: 'saved-report', simplify: true }, '/reports/saved-report', { view: 'summary', answer_detail: 'summary', raw_results_limit: 10 }],
  ['full report', { resource: 'report', operation: 'get', reportId: 'saved-report', simplify: false }, '/reports/saved-report', { view: 'full', answer_detail: 'summary', raw_results_limit: 10 }],
  ['client brief', { resource: 'clientBrief', operation: 'get', projectId, timeframe: '90d' }, `/projects/${projectId}/client-brief`, { timeframe: '90d' }],
  ['trends', { resource: 'visibilityTrend', operation: 'get', projectId, timeframe: '7d' }, `/projects/${projectId}/visibility-trends`, { timeframe: '7d' }],
]) {
  test(`${name} uses the documented read-only API contract and credential helper`, async () => {
    const ctx = context(parameters)
    const [result] = await GlimAi.prototype.execute.call(ctx)
    assert.equal(ctx.requests.length, 1)
    assert.deepEqual(ctx.requests[0], { credentialType: 'glimAiApi', method: 'GET', url: `https://tryglim.ai/api/v1${path}`, qs, json: true })
    assert.deepEqual(result, [{ json: { id: 'saved-report' }, pairedItem: { item: 0 } }])
  })
}

test('project list becomes one linked output per project', async () => {
  const ctx = context({ resource: 'project', operation: 'getMany' }, { data: [{ id: 'one' }, { id: 'two' }], meta: { billing: 'private' } })
  const [result] = await GlimAi.prototype.execute.call(ctx)
  assert.deepEqual(result, [{ json: { id: 'one' }, pairedItem: { item: 0 } }, { json: { id: 'two' }, pairedItem: { item: 0 } }])
})

test('empty projects return no fabricated project', async () => {
  const ctx = context({ resource: 'project', operation: 'getMany' }, { data: [] })
  assert.deepEqual(await GlimAi.prototype.execute.call(ctx), [[]])
})

test('each incoming item retains its paired item link', async () => {
  const ctx = context([{ resource: 'project', operation: 'getMany' }, { resource: 'account', operation: 'get', projectId }])
  const [result] = await GlimAi.prototype.execute.call(ctx)
  assert.deepEqual(result.map((item) => item.pairedItem.item), [0, 1])
})

for (const value of ['', '../projects', 'not-a-uuid']) {
  test(`rejects invalid project ID ${JSON.stringify(value)} before a request`, async () => {
    const ctx = context({ resource: 'report', operation: 'getLatest', projectId: value, simplify: true })
    await assert.rejects(() => GlimAi.prototype.execute.call(ctx), /valid Project ID/)
    assert.equal(ctx.requests.length, 0)
  })
}

test('report ID cannot change the destination host or add query parameters', async () => {
  const ctx = context({ resource: 'report', operation: 'get', reportId: 'https://example.com/a?x=1', simplify: true })
  await GlimAi.prototype.execute.call(ctx)
  assert.equal(ctx.requests[0].url, 'https://tryglim.ai/api/v1/reports/https%3A%2F%2Fexample.com%2Fa%3Fx%3D1')
})

test('empty report IDs stop before calling the API', async () => {
  const ctx = context({ resource: 'report', operation: 'get', reportId: ' ', simplify: true })
  await assert.rejects(() => GlimAi.prototype.execute.call(ctx), /valid Report ID/)
  assert.equal(ctx.requests.length, 0)
})

for (const reportId of ['.', '..']) {
  test(`rejects URL-normalized path segment ${reportId}`, async () => {
    const ctx = context({ resource: 'report', operation: 'get', reportId, simplify: true })
    await assert.rejects(() => GlimAi.prototype.execute.call(ctx), /valid Report ID/)
    assert.equal(ctx.requests.length, 0)
  })
}

test('unsupported operations cannot silently become another request', async () => {
  const ctx = context({ resource: 'report', operation: 'delete', projectId })
  await assert.rejects(() => GlimAi.prototype.execute.call(ctx), /supported resource and operation/)
  assert.equal(ctx.requests.length, 0)
})

test('API denials propagate without substituting empty data', async () => {
  const denial = new Error('Unauthorized')
  const ctx = context({ resource: 'project', operation: 'getMany' }, denial)
  await assert.rejects(() => GlimAi.prototype.execute.call(ctx), /Unauthorized/)
})

test('continue-on-fail returns linked failures', async () => {
  const ctx = context({ resource: 'project', operation: 'getMany' }, new Error('Rate limited'), true)
  assert.deepEqual(await GlimAi.prototype.execute.call(ctx), [[{ json: { error: 'Rate limited' }, pairedItem: { item: 0 } }]])
})

test('missing data is distinguished from an empty successful list', async () => {
  const ctx = context({ resource: 'project', operation: 'getMany' }, {})
  await assert.rejects(() => GlimAi.prototype.execute.call(ctx), /returned no data/)
})

test('credential keeps the key secret and validates with a read request', () => {
  const credential = new GlimAiApi()
  assert.equal(credential.properties[0].typeOptions.password, true)
  assert.equal(credential.authenticate.properties.headers.Authorization, '=Bearer {{$credentials.apiKey}}')
  assert.deepEqual(credential.test.request, { baseURL: 'https://tryglim.ai/api/v1', url: '/projects', method: 'GET' })
})

test('Project ID appears for project reads and only latest-report reads', () => {
  const fields = new GlimAi().description.properties.filter((field) => field.name === 'projectId')
  const visible = (resource, operation) => fields.filter((field) => Object.entries(field.displayOptions.show).every(([key, values]) => values.includes({ resource, operation }[key])))
  for (const resource of ['account', 'clientBrief', 'visibilityTrend']) assert.equal(visible(resource, 'get').length, 1)
  assert.equal(visible('report', 'getLatest').length, 1)
  assert.equal(visible('report', 'get').length, 0)
  assert.equal(visible('project', 'getMany').length, 0)
})
