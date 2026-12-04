#!/usr/bin/env node
/**
 * 前端模块边界校验（零依赖）。
 *
 * 被 CI 或 `make check-boundaries` 调用。规则来自 AGENTS.md：
 *   1. 跨模块只能从 modules/<x>/index.ts 导入，禁止深层导入
 *   2. shared/ 不得 import modules/ 与 app/
 *   3. modules/ 不得 import app/
 *   4. 依赖方向单向：app → modules → shared
 *   5. packages/{shared-types,utils,api-client} 内禁止浏览器专属 API
 *   6. 组件目录不得出现 components/.../components/ 套娃
 *   7. 禁止散落的 url.ts
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const clientsDir = join(root, 'clients')
const appsDir = join(clientsDir, 'apps')
const packagesDir = join(clientsDir, 'packages')

const violations = []
const report = (file, message) => violations.push(`${relative(root, file)}: ${message}`)

function walk(dir) {
  const out = []
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return out
  }
  for (const entry of entries) {
    const full = join(dir, entry)
    if (entry === 'node_modules' || entry === 'dist') continue
    const stat = statSync(full)
    if (stat.isDirectory()) out.push(...walk(full))
    else out.push(full)
  }
  return out
}

function layerOf(srcRelative) {
  if (srcRelative.startsWith('app/')) return { layer: 'app' }
  if (srcRelative.startsWith('modules/')) {
    const name = srcRelative.split('/')[1]
    return { layer: 'module', name }
  }
  if (srcRelative.startsWith('shared/')) return { layer: 'shared' }
  return { layer: 'root' }
}

const IMPORT_RE = /(?:import|export)[\s\S]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g

const appDirs = readdirSync(appsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)

for (const app of appDirs) {
  const srcDir = join(appsDir, app, 'src')
  const files = walk(srcDir).filter((file) => /\.(ts|tsx)$/.test(file))

  for (const file of files) {
    const rel = relative(srcDir, file).split('\\').join('/')
    const { layer, name } = layerOf(rel)
    const source = readFileSync(file, 'utf8')

    if (rel.endsWith('url.ts')) {
      report(file, '禁止散落的 url.ts，业务接口请收敛到 modules/<domain>/api.ts')
    }
    if (/\/components\/[^/]+\/components\//.test(`/${rel}`)) {
      report(file, 'components/ 内不得再嵌套 components/')
    }

    const isTest = /\.test\.(ts|tsx)$/.test(rel)
    if (isTest) continue

    for (const match of source.matchAll(IMPORT_RE)) {
      const spec = match[1] ?? match[2]
      if (!spec) continue

      const moduleMatch = /^@modules\/([^/]+)(\/.*)?$/.exec(spec)
      if (moduleMatch) {
        const target = moduleMatch[1]
        const rest = moduleMatch[2] ?? ''
        if (layer === 'module' && name === target && rest) continue
        if (rest && rest !== '/index') {
          report(file, `跨模块深层导入 "${spec}"，请改为 "@modules/${target}"`)
        }
        if (layer === 'shared') {
          report(file, `shared/ 不得 import 业务模块 "${spec}"`)
        }
        if (layer === 'root') {
          report(file, `入口文件不应直接 import 业务模块 "${spec}"`)
        }
        continue
      }

      if (spec.startsWith('@app/')) {
        if (layer === 'module' || layer === 'shared') {
          report(file, `"${layer}" 层不得 import app/ 层：${spec}`)
        }
        continue
      }

      if (spec.startsWith('.')) {
        const targetRel = join(rel, '..', spec).split('\\').join('/')
        const normalized = targetRel.replace(/\/+/g, '/')
        const moduleTarget = /^modules\/([^/]+)/.exec(normalized)
        if (moduleTarget) {
          const target = moduleTarget[1]
          const allowed = layer === 'module' && name === target
          if (!allowed) {
            report(file, `跨模块相对导入 "${spec}"，请改为 "@modules/${target}"`)
          }
          continue
        }
        if (layer === 'shared' && normalized.startsWith('app/')) {
          report(file, `shared/ 不得 import app/：${spec}`)
        }
      }
    }
  }
}

const DOM_GLOBALS = /\b(window|document|localStorage|sessionStorage)\b/
const stripComments = (source) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

for (const pkg of ['shared-types', 'utils', 'api-client']) {
  const srcDir = join(packagesDir, pkg, 'src')
  for (const file of walk(srcDir).filter((f) => /\.(ts|tsx)$/.test(f))) {
    const source = stripComments(readFileSync(file, 'utf8'))
    if (DOM_GLOBALS.test(source)) {
      report(file, `跨端包 ${pkg} 内禁止使用浏览器专属对象`)
    }
  }
}

if (violations.length > 0) {
  console.error('模块边界校验失败：')
  for (const violation of violations) console.error(`  ✗ ${violation}`)
  process.exit(1)
}

console.log('模块边界校验通过。')
