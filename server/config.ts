/* istanbul ignore file */
import { AgentConfig } from '@ministryofjustice/hmpps-rest-client'

const production = process.env.NODE_ENV === 'production'

function get<T>(name: string, fallback: T, options = { requireInProduction: false }): T | string {
  if (process.env[name]) {
    return process.env[name]
  }
  if (fallback !== undefined && (!production || !options.requireInProduction)) {
    return fallback
  }
  throw new Error(`Missing env var ${name}`)
}

const requiredInProduction = { requireInProduction: true }

const auditConfig = () => {
  const auditEnabled = get('AUDIT_ENABLED', 'false') === 'true'
  return {
    enabled: auditEnabled,
    queueUrl: get(
      'AUDIT_SQS_QUEUE_URL',
      'http://localhost:4566/000000000000/mainQueue',
      auditEnabled ? requiredInProduction : undefined,
    ),
    serviceName: get('AUDIT_SERVICE_NAME', 'UNASSIGNED', auditEnabled ? requiredInProduction : undefined),
    region: get('AUDIT_SQS_REGION', 'eu-west-2'),
  }
}

export default {
  buildNumber: get('BUILD_NUMBER', '1_0_0', requiredInProduction),
  productId: get('PRODUCT_ID', 'UNASSIGNED', requiredInProduction),
  gitRef: get('GIT_REF', 'xxxxxxxxxxxxxxxxxxx', requiredInProduction),
  branchName: get('GIT_BRANCH', 'xxxxxxxxxxxxxxxxxxx', requiredInProduction),
  production,
  environment: get('ENVIRONMENT', 'local'),
  https: process.env.NO_HTTPS === 'true' ? false : production,
  staticResourceCacheDuration: '1h',
  sentry: {
    dsn: get('SENTRY_DSN', null, requiredInProduction),
  },
  redis: {
    enabled: get('REDIS_ENABLED', 'false', requiredInProduction) === 'true',
    host: get('REDIS_HOST', 'localhost', requiredInProduction),
    port: parseInt(get('REDIS_PORT', ''), 10) || 6379,
    password: process.env.REDIS_AUTH_TOKEN,
    tls_enabled: get('REDIS_TLS_ENABLED', 'false'),
  },
  session: {
    secret: get('SESSION_SECRET', 'app-insecure-default-session', requiredInProduction),
    expiryMinutes: Number(get('WEB_SESSION_TIMEOUT_IN_MINUTES', 120)),
  },
  apis: {
    hmppsAuth: {
      url: get('HMPPS_AUTH_URL', 'http://localhost:9090/auth', requiredInProduction),
      healthPath: '/health/ping',
      externalUrl: get('HMPPS_AUTH_EXTERNAL_URL', get('HMPPS_AUTH_URL', 'http://localhost:9090/auth')),
      timeout: {
        response: Number(get('HMPPS_AUTH_TIMEOUT_RESPONSE', 5000)),
        deadline: Number(get('HMPPS_AUTH_TIMEOUT_DEADLINE', 10000)),
      },
      agent: new AgentConfig(Number(get('HMPPS_AUTH_TIMEOUT_RESPONSE', 5000))),
      authClientId: get('AUTH_CODE_CLIENT_ID', 'clientid', requiredInProduction),
      authClientSecret: get('AUTH_CODE_CLIENT_SECRET', 'clientsecret', requiredInProduction),
      systemClientId: get('CLIENT_CREDS_CLIENT_ID', 'clientid', requiredInProduction),
      systemClientSecret: get('CLIENT_CREDS_CLIENT_SECRET', 'clientsecret', requiredInProduction),
    },
    tokenVerification: {
      url: get('TOKEN_VERIFICATION_API_URL', 'http://localhost:8100', requiredInProduction),
      healthPath: '/health/ping',
      timeout: {
        response: Number(get('TOKEN_VERIFICATION_API_TIMEOUT_RESPONSE', 5000)),
        deadline: Number(get('TOKEN_VERIFICATION_API_TIMEOUT_DEADLINE', 10000)),
      },
      agent: new AgentConfig(Number(get('TOKEN_VERIFICATION_API_TIMEOUT_RESPONSE', 5000))),
      enabled: get('TOKEN_VERIFICATION_ENABLED', 'false') === 'true',
    },
    sasApi: {
      url: get('SAS_API_URL', 'http://localhost:8080', requiredInProduction),
      healthPath: '/health/ping',
      timeout: {
        response: Number(get('SAS_API_TIMEOUT_RESPONSE', 5000)),
        deadline: Number(get('SAS_API_TIMEOUT_DEADLINE', 10000)),
      },
      agent: new AgentConfig(Number(get('SAS_API_TIMEOUT_RESPONSE', 5000))),
    },
    probationApi: {
      url: get(
        'COMPONENT_API_URL',
        'https://probation-frontend-components-dev.hmpps.service.justice.gov.uk',
        requiredInProduction,
      ),
      healthPath: '/health/ping',
      timeout: {
        response: Number(get('PROBATION_API_TIMEOUT_RESPONSE', 5000)),
        deadline: Number(get('PROBATION_API_TIMEOUT_DEADLINE', 10000)),
      },
      agent: new AgentConfig(Number(get('PROBATION_API_TIMEOUT_RESPONSE', 5000))),
    },
    osDataHubApi: {
      url: get('OS_DATAHUB_API_URL', 'https://api.os.uk', requiredInProduction),
      healthPath: '/ping',
      timeout: {
        response: Number(get('OS_DATAHUB_API_TIMEOUT_RESPONSE', 5000)),
        deadline: Number(get('OS_DATAHUB_API_TIMEOUT_DEADLINE', 10000)),
      },
      agent: new AgentConfig(Number(get('OS_DATAHUB_API_TIMEOUT_RESPONSE', 5000))),
      apiKey: get('OS_DATAHUB_API_KEY', 'os-datahub-api-key', requiredInProduction),
    },
  },
  uis: {
    cas1Url: get('CAS1_URL', 'https://approved-premises-dev.hmpps.service.justice.gov.uk/', requiredInProduction),
    cas2Url: get(
      'CAS2_URL',
      'https://community-accommodation-tier-2-dev.hmpps.service.justice.gov.uk/',
      requiredInProduction,
    ),
    cas3Url: get(
      'CAS3_URL',
      'https://transitional-accommodation-dev.hmpps.service.justice.gov.uk/',
      requiredInProduction,
    ),
  },
  sqs: {
    audit: auditConfig(),
  },
  ingressUrl: get('INGRESS_URL', 'http://localhost:3000', requiredInProduction),
  environmentName: get('ENVIRONMENT_NAME', ''),
  deliusUrl: get('DELIUS_URL', 'https://ndelius.test.probation.service.justice.gov.uk'),
  supportLinks: {
    accessRequest:
      'https://teams.microsoft.com/l/channel/19%3Az5eNiEz8KnTOyRQbO1DiirfQqckpP92l0qblWr4_htk1%40thread.tacv2/Accommodation%20service%20pilot%20-%20London?groupId=fa3ba1cb-3f4f-412b-96d5-eedc6066559b&tenantId=c6874728-71e6-41fe-a9e1-2e8c36776ad8',
    feedbackForm:
      'https://forms.office.com/Pages/ResponsePage.aspx?id=KEeHxuZx_kGp4S6MNndq2Adf8r0ejchAr6mKGKLe-MVUQlBKQ1JPMk9IS1laNDdYNzlPODE1TklRUSQlQCN0PWcu',
  },
  allowedRoles: get('SAS_ALLOWED_ROLES', '', requiredInProduction)
    .split(/[\s,]+/)
    .filter(Boolean),
  flags: {
    maintenanceMode: get('MAINTENANCE_MODE', 'false') === 'true',
    maintenanceModeAllowlist: get('MAINTENANCE_MODE_ALLOWLIST', ''),
    hideManualAddressEntry: get('HIDE_MANUAL_ADDRESS_ENTRY', 'false') === 'true',
    cas2Enabled: get('CAS2_ENABLED', 'false') === 'true',
    cas2ManualArrivalEnabled: get('CAS2_MANUAL_ARRIVAL_ENABLED', 'false') === 'true',
  },
  timeoutOverrides: {
    sasCasesApi: {
      response: Number(get('SAS_CASES_API_TIMEOUT_RESPONSE', 5000)),
      deadline: Number(get('SAS_CASES_API_TIMEOUT_DEADLINE', 10000)),
    },
  },
}
