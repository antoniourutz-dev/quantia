import { render,screen,fireEvent } from '@testing-library/react';
import { describe,it,expect,vi } from 'vitest';
import StudyAtlas from './StudyAtlas';
import type { StudyAtlasData } from './atlas';
const data:StudyAtlasData={
 schema_version:'1.0.0',curriculum_key:'demo',topic_code:'DEMO-T01',topic_id:'2c49b702-8810-48d3-9d63-44c3c09b2328',
 source:{document_id:'42df4d03-71bb-4882-8094-9a1f7dd6a47a',version_id:'e7cba094-938d-49ca-904d-046fcf5ecb50',version:'1.5',body_sha256:'a'.repeat(64),legal_url:'https://www.boe.es/'},
 atlas_version:'0.2',status:'draft',coverage:'partial',
 sheets:[{id:'T01-ESK-001',title:'Garantías',objective:'Distinguir regímenes',priority:'A',rules:[{anchor:'T01-E01-R010',article:'53.1'}],
 blocks:[{type:'hierarchy',root:'Localiza el derecho',branches:[{label:'Capítulo II',items:['Garantía general']}]},{type:'table',columns:['Ámbito','Amparo'],rows:[['14','Sí']]},{type:'ordered_list',heading:'Principios',items:['Eficacia','Jerarquía']}],recall:[{question:'¿Qué garantía?',answer:'Respuesta de recuperación'}]}]
};
describe('StudyAtlas',()=>{
 it('renders all supported blocks, navigates to manual and hides answers until requested',()=>{
   const onManual=vi.fn();
   render(<StudyAtlas atlas={data} status="draft" manualCurrent onManual={onManual}/>);
   expect(screen.getByText('Localiza el derecho')).toBeVisible();
   expect(screen.getByRole('table')).toBeVisible();
   expect(screen.getByText('Eficacia')).toBeVisible();
   fireEvent.click(screen.getByRole('button',{name:'Art. 53.1 · Manual'}));
   expect(onManual).toHaveBeenCalledWith('T01-E01-R010');
   fireEvent.click(screen.getByRole('button',{name:'Practicar de memoria'}));
   expect(screen.queryByText('Localiza el derecho')).toBeNull();
   expect(screen.queryByText('Respuesta de recuperación')).toBeNull();
   expect(screen.getByRole('button',{name:'Comprobar respuesta'})).toBeDisabled();
   fireEvent.change(screen.getByRole('textbox'),{target:{value:'Una respuesta de prueba'}});
   fireEvent.click(screen.getByRole('button',{name:'Comprobar respuesta'}));
   expect(screen.getByText('Respuesta de recuperación')).toBeVisible();
   fireEvent.click(screen.getByRole('button',{name:'Estudiar'}));
   expect(screen.getByText('Localiza el derecho')).toBeVisible();
 });
 it('warns if the source version is not current',()=>{
   render(<StudyAtlas atlas={data} status="published" manualCurrent={false} onManual={vi.fn()}/>);
   expect(screen.getByRole('status')).toHaveTextContent('otra versión');
   expect(screen.getByRole('button',{name:'Art. 53.1 · Manual'})).toBeDisabled();
 });
});
