import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow'
import type {
  IDataObject,
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
  JsonObject,
} from 'n8n-workflow'

import { properties } from './descriptions'

export class GlimAi implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Glim AI',
    name: 'glimAi',
    icon: { light: 'file:glim.svg', dark: 'file:glim.svg' },
    group: ['transform'],
    version: 1,
    usableAsTool: true,
    subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
    description: 'Read saved AI visibility reports, trends, and client briefs from Glim AI',
    defaults: { name: 'Glim AI' },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [{ name: 'glimAiApi', required: true }],
    properties,
  }

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData()
    const output: INodeExecutionData[] = []

    for (let i = 0; i < items.length; i++) {
      try {
        const resource = this.getNodeParameter('resource', i) as string
        const operation = this.getNodeParameter('operation', i) as string
        let path: string
        const qs: IDataObject = {}

        if (resource === 'project' && operation === 'getMany') {
          path = '/projects'
        } else if (resource === 'report' && operation === 'get') {
          const reportId = (this.getNodeParameter('reportId', i) as string).trim()
          if (!reportId || reportId.length > 250 || reportId === '.' || reportId === '..') {
            throw new NodeOperationError(this.getNode(), 'Enter a valid Report ID', { itemIndex: i })
          }
          path = `/reports/${encodeURIComponent(reportId)}`
          qs.view = this.getNodeParameter('simplify', i) ? 'summary' : 'full'
          // Full output remains bounded; verbatim answers have their own API endpoint.
          qs.answer_detail = 'summary'
          qs.raw_results_limit = 10
        } else {
          const supported = (resource === 'report' && operation === 'getLatest')
            || (resource === 'visibilityTrend' && operation === 'get')
            || (resource === 'clientBrief' && operation === 'get')
            || (resource === 'account' && operation === 'get')
          if (!supported) {
            throw new NodeOperationError(this.getNode(), 'Select a supported resource and operation', { itemIndex: i })
          }

          const projectId = (this.getNodeParameter('projectId', i) as string).trim()
          if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId)) {
            throw new NodeOperationError(this.getNode(), 'Enter a valid Project ID from List Brand Projects', { itemIndex: i })
          }

          if (resource === 'report') {
            path = '/reports/latest'
            qs.projectId = projectId
            qs.source = 'main'
            qs.view = this.getNodeParameter('simplify', i) ? 'summary' : 'full'
            qs.answer_detail = 'summary'
            qs.raw_results_limit = 10
          } else if (resource === 'account') {
            path = '/account-status'
            qs.projectId = projectId
          } else {
            path = `/projects/${projectId}/${resource === 'clientBrief' ? 'client-brief' : 'visibility-trends'}`
            qs.timeframe = this.getNodeParameter('timeframe', i) as string
          }
        }

        const response = await this.helpers.httpRequestWithAuthentication.call(this, 'glimAiApi', {
          method: 'GET',
          url: `https://tryglim.ai/api/v1${path}`,
          qs,
          json: true,
        }) as { data?: IDataObject | IDataObject[] }

        if (!response || response.data === undefined || response.data === null) {
          throw new NodeOperationError(this.getNode(), 'Glim AI returned no data', {
            itemIndex: i,
            description: 'Check that the project has saved results and try again',
          })
        }

        const data = Array.isArray(response.data) ? response.data : [response.data]
        for (const json of data) output.push({ json, pairedItem: { item: i } })
      } catch (error) {
        if (this.continueOnFail()) {
          output.push({
            json: { error: error instanceof Error ? error.message : 'Could not retrieve Glim AI data' },
            pairedItem: { item: i },
          })
          continue
        }
        throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i })
      }
    }
    return [output]
  }
}
