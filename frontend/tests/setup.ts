import { afterAll, vi } from 'vitest'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
afterAll(() => { vi.unstubAllGlobals() })
