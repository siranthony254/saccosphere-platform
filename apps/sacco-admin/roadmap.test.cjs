const test=require('node:test')
const assert=require('node:assert/strict')
const React=require('react')
const {renderToStaticMarkup}=require('react-dom/server')
const ts=require('typescript')
const fs=require('node:fs')
require.extensions['.tsx']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{
  compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}
}).outputText,file)

test('F12 an unsourced answer is never shown or linked',()=>{
  const {Answer}=require('./src/components/AdminAsk.tsx')
  const answer={text:'The figures are verified',sources:[]}
  const render=()=>renderToStaticMarkup(React.createElement(Answer,{answer}))
  assert.doesNotMatch(render(),/figures are verified/)
  answer.sources.push({title:'Loan report',reference:'Table 2'})
  assert.match(render(),/Table 2/)
  assert.match(render(),/figures are verified/)
})
