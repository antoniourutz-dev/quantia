import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Run before publishing any NEW C1 batch. Does not connect to Supabase or
// alter existing questions. The same registry drives the application.
const source = await readFile(new URL('../src/lib/c1TopicSections.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
const { validateC1EditorialAssignment, c1EditorialSectionChoices } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
const [file, topic] = process.argv.slice(2);
if (file === '--list') {
  const choices = c1EditorialSectionChoices(Number(topic));
  if (!choices.length) { console.error('Tema inválido.'); process.exitCode = 1; }
  else console.log(JSON.stringify(choices.map(({key,title})=>({key,title})), null, 2));
} else if (!file) {
  console.error('Uso: node scripts/check-c1-editorial.mjs lote.json | --list 6');
  process.exitCode = 1;
} else {
  const batch = JSON.parse(await readFile(file, 'utf8'));
  if (!Array.isArray(batch) || !batch.length) throw Error('Se requiere un array JSON no vacío.');
  const issues = [];
  const seen = new Set();
  for (const [index,row] of batch.entries()) {
    if (!row || typeof row !== 'object') { issues.push({row:index+1,error:'Registro inválido.'}); continue; }
    const error = validateC1EditorialAssignment(row.topic_number, row.study_section_key, row.ley_referencia);
    if (error) issues.push({row:index+1,error});
    const id = row.origin_item_key ?? row.id;
    if (id!=null) {
      const key=String(id);
      if (seen.has(key)) issues.push({row:index+1,error:'Identificador duplicado en el lote.'});
      seen.add(key);
    }
  }
  console.log(JSON.stringify({total:batch.length,issues}, null, 2));
  if (issues.length) process.exitCode = 1;
}
