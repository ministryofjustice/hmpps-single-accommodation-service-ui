import fs from 'fs'
import { defaultInstrumentations } from '@ministryofjustice/hmpps-azure-telemetry'
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http'

describe('app insights compatibility', () => {
  it('uses bunyan v1', () => {
    // See https://github.com/Microsoft/node-diagnostic-channel/blob/master/src/diagnostic-channel-publishers/README.md
    const packageData = JSON.parse(fs.readFileSync('./package.json', 'utf-8'))
    // eslint-disable-next-line no-useless-escape
    expect(packageData.dependencies.bunyan).toMatch(/[^\.]1\..*/)
  })

  it('uses the same HTTP instrumentation as the telemetry package', () => {
    expect(
      defaultInstrumentations.filter(instrumentation => instrumentation instanceof HttpInstrumentation),
    ).toHaveLength(1)
  })
})
