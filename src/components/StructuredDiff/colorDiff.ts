import { isEnvDefinedFalsy } from '../../utils/envUtils.js'

type ColorDiffModule = {
  ColorDiff: unknown
  ColorFile: unknown
  getSyntaxTheme: (themeName: string) => unknown
}

export type SyntaxTheme = unknown
export type ColorModuleUnavailableReason = 'env' | 'missing'

let cachedColorDiffModule: ColorDiffModule | null | undefined

function loadColorDiffModule(): ColorDiffModule | null {
  if (cachedColorDiffModule !== undefined) {
    return cachedColorDiffModule
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('color-diff-napi') as ColorDiffModule
    cachedColorDiffModule = mod
    return mod
  } catch {
    cachedColorDiffModule = null
    return null
  }
}

/**
 * Returns a static reason why the color-diff module is unavailable, or null if available.
 * 'env' = disabled via CLAUDE_CODE_SYNTAX_HIGHLIGHT
 *
 * The TS port of color-diff works in all build modes, so the only way to
 * disable it is via the env var.
 */
export function getColorModuleUnavailableReason(): ColorModuleUnavailableReason | null {
  if (isEnvDefinedFalsy(process.env.CLAUDE_CODE_SYNTAX_HIGHLIGHT)) {
    return 'env'
  }
  if (!loadColorDiffModule()) {
    return 'missing'
  }
  return null
}

export function expectColorDiff(): unknown | null {
  const mod = loadColorDiffModule()
  return getColorModuleUnavailableReason() === null ? mod?.ColorDiff ?? null : null
}

export function expectColorFile(): unknown | null {
  const mod = loadColorDiffModule()
  return getColorModuleUnavailableReason() === null ? mod?.ColorFile ?? null : null
}

export function getSyntaxTheme(themeName: string): SyntaxTheme | null {
  const mod = loadColorDiffModule()
  return getColorModuleUnavailableReason() === null
    ? (mod?.getSyntaxTheme(themeName) as SyntaxTheme)
    : null
}
