/**
 * Generates the embedded vendor logo table for patched/turnstats-renderer-snippet.js.
 * Source SVGs: lobehub/lobe-icons (MIT) & simple-icons (CC0), 24x24 viewBox.
 * Run only when updating vendor logos; build.mjs uses the committed snippet directly.
 */
import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve('../.scratch/lobe-logos')
const simpleDir = path.resolve('../.scratch/vendor-logos')

const vendors = [
  ['deepseek', 'deepseek-color.svg', null],
  ['hunyuan', 'hunyuan-color.svg', null],
  ['tencentcloud', 'tencentcloud-color.svg', null],
  ['openai', '../vendor-logos/openai.svg', '#10A37F'],
  ['claude', 'claude-color.svg', null],
  ['anthropic', '../vendor-logos/anthropic.svg', '#D97757'],
  ['gemini', 'gemini-color.svg', null],
  ['google', 'google-color.svg', null],
  ['qwen', 'qwen-color.svg', null],
  ['alibaba', 'alibaba-color.svg', null],
  ['glm', 'glmv-color.svg', null],
  ['chatglm', 'chatglm-color.svg', null],
  ['zhipu', 'zhipu-color.svg', null],
  ['kimi', 'kimi-color.svg', null],
  ['doubao', 'doubao-color.svg', null],
  ['bytedance', 'bytedance-color.svg', null],
  ['ernie', 'wenxin-color.svg', null],
  ['baidu', 'baidu-color.svg', null],
  ['minimax', 'minimax-color.svg', null],
  ['meta', 'meta-color.svg', null],
  ['mistral', 'mistral-color.svg', null],
  ['grok', 'grok.svg', '#111827'],
  ['cohere', 'cohere-color.svg', null],
  ['baichuan', 'baichuan-color.svg', null],
  ['stepfun', 'stepfun-color.svg', null],
  ['iflytek', 'iflytekcloud-color.svg', null],
  ['spark', 'spark-color.svg', null],
  ['yi', 'yi-color.svg', '#111827'],
  ['zeroone', 'zeroone-color.svg', '#111827'],
  ['aws', 'aws-color.svg', null],
  ['bedrock', 'bedrock-color.svg', null],
  ['nova', 'nova-color.svg', null],
  ['microsoft', 'microsoft-color.svg', null],
  ['copilot', 'copilot-color.svg', null],
  ['codex', 'codex-color.svg', null],
  ['nvidia', 'nvidia-color.svg', null],
  ['huawei', 'huawei-color.svg', null],
  ['sensenova', 'sensenova-color.svg', null],
  ['skywork', 'skywork-color.svg', null],
  ['internlm', 'internlm-color.svg', null],
  ['ling', 'ling-color.svg', '#144DFF'],
  ['longcat', 'longcat-color.svg', null],
  ['yuanbao', 'yuanbao-color.svg', null],
  ['ai360', 'ai360-color.svg', null],
  ['modelscope', 'modelscope-color.svg', null],
  ['siliconcloud', 'siliconcloud-color.svg', null],
  ['openrouter', 'openrouter-color.svg', null],
  ['ollama', 'ollama.svg', '#111827']
]

function normalize(file, fill) {
  let svg = fs.readFileSync(path.resolve(dir, file), 'utf8').trim()
  svg = svg.replace(/<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  svg = svg.replace(/<title>[\s\S]*?<\/title>/g, '')
  svg = svg.replace(/\s+id="lobe-icons-/g, ' id="tpstats-lobe-')
  svg = svg.replace(/url\(#lobe-icons-/g, 'url(#tpstats-lobe-')
  if (fill) svg = svg.replace(/<path(?![^>]*\bfill=)/g, `<path fill="${fill}"`)
  return `'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' + ${JSON.stringify(svg)} + '</svg>'`
}

const entries = vendors.map(([key, file, fill]) => `  ${key}: ${normalize(file, fill)},`).join('\n')
const out = `/* Vendor logos: lobehub/lobe-icons (MIT) & simple-icons (CC0), embedded for offline use. */\nvar TPSTATS_VENDOR_LOGOS = {\n${entries}\n};\n\nvar TPSTATS_VENDOR_RULES = [\n  ['hunyuan', /hunyuan|hy[0-9]|tencent[-_]?hy|yuanbao/i],\n  ['deepseek', /deepseek/i],\n  ['openai', /\\b(gpt[-0-9]|chatgpt|openai|o[134](?:[-a-z]|$)|codex)/i],\n  ['claude', /claude|anthropic/i],\n  ['gemini', /gemini|google|vertex|palm|gemma|nanobanana/i],\n  ['qwen', /qwen|tongyi|bailian/i],\n  ['glm', /\\b(glm|chatglm|zhipu|bigmodel)/i],\n  ['kimi', /kimi|moonshot/i],\n  ['doubao', /doubao|seed[-0-9]|volcengine|bytedance|\\bark[-_]/i],\n  ['ernie', /ernie|wenxin/i],\n  ['minimax', /minimax|abab/i],\n  ['meta', /llama|meta/i],\n  ['mistral', /mistral|mixtral|codestral|magistral/i],\n  ['grok', /grok|xai|x-ai/i],\n  ['cohere', /cohere|command[-_ ]?(r|a|plus|light)/i],\n  ['baichuan', /baichuan/i],\n  ['stepfun', /step[-_ ]?[0-9a-z]|stepfun/i],\n  ['iflytek', /iflytek|xinghuo|spark[-_ ]?(desk|pro|ultra)/i],\n  ['yi', /(^|[\\/ _-])yi[-_ ]?[0-9]|01ai|zeroone/i],\n  ['aws', /amazon|bedrock|titan/i],\n  ['microsoft', /phi[-_ ]?[0-9]|copilot|microsoft/i],\n  ['nvidia', /nvidia|nemotron/i],\n  ['sensenova', /sensenova/i],\n  ['skywork', /skywork/i],\n  ['internlm', /internlm/i],\n  ['ling', /(^|[\\/ _-])ling[-_ ]?[0-9]/i],\n  ['longcat', /longcat/i],\n  ['ai360', /ai360|zhinao|360[-_ ]?(zhinao|llm)/i],\n  ['alibaba', /alibaba|qwen/i],\n  ['baidu', /baidu|ernie/i],\n  ['bytedance', /bytedance|doubao/i],\n  ['huawei', /huawei|pangu/i],\n  ['tencentcloud', /tencent|tokenplan/i],\n  ['siliconcloud', /siliconcloud|siliconflow/i],\n  ['openrouter', /openrouter/i],\n  ['modelscope', /modelscope/i],\n  ['ollama', /ollama/i]\n];\n\nfunction tpstatsVendorKey(provider, model) {\n  var text = String(model || '') + ' ' + String(provider || '');\n  for (var i = 0; i < TPSTATS_VENDOR_RULES.length; i++) {\n    if (TPSTATS_VENDOR_RULES[i][1].test(text)) return TPSTATS_VENDOR_RULES[i][0];\n  }\n  return null;\n}\n\nvar TPSTATS_LOGO_SVG =\n  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' +\n  '<path d="M12 2.8l2.1 5.1 5.1 2.1-5.1 2.1L12 17.2l-2.1-5.1L4.8 10l5.1-2.1L12 2.8z" fill="#ffffff"/>' +\n  '<path d="M18.6 15.6l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1 1-2.4z" fill="#ffffff" opacity=".85"/>' +\n  '</svg>';\n`
fs.writeFileSync(path.resolve('scripts/vendor-logos-generated.js'), out)
console.log('wrote scripts/vendor-logos-generated.js', out.length)
