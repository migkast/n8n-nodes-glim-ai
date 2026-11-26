import type { IAuthenticateGeneric, ICredentialTestRequest, ICredentialType, INodeProperties } from 'n8n-workflow'

export class GlimAiApi implements ICredentialType {
  name = 'glimAiApi'
  displayName = 'Glim AI API'
  documentationUrl = 'https://tryglim.ai/docs/api'
  icon = 'file:../nodes/GlimAi/glim.svg' as const

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      description: 'Create an API key in Glim AI under Settings → API keys',
    },
  ]

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: { headers: { Authorization: '=Bearer {{$credentials.apiKey}}' } },
  }

  test: ICredentialTestRequest = {
    request: { baseURL: 'https://tryglim.ai/api/v1', url: '/projects', method: 'GET' },
  }
}
