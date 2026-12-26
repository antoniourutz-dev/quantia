import { describe,expect,it } from 'vitest';
import shell from '../authenticatedShell/shellTypes.ts?raw';
import inventory from '../../../docs/kuantia-inventario-3-5.md?raw';
import { modes } from './free';
import { short } from './catalogue';

describe('C1 · continuidad entre versiones',()=>{
  it('documents every legacy shell view exactly once',()=>{
    const source=shell.split('export type ShellView =')[1].split(';')[0];
    const views=[...source.matchAll(/['"]([a-z-]+)['"]/g)].map(m=>m[1]).sort();
    const rows=[...inventory.matchAll(/^\| `([a-z-]+)` \|/gm)].map(m=>m[1]).sort();
    expect(views.length).toBeGreaterThanOrEqual(23);
    expect(rows).toEqual(views);
  });
  it('keeps the original question bank and the five entry points discoverable',()=>{
    expect(modes).toEqual(['topics','cases','challenge','custom','errors']);
    const official='Denominación oficial íntegra y detallada del programa de la oposición';
    const titles=Array.from({length:34},(_,i)=>short({number:i+1,title:official}));
    expect(new Set(titles).size).toBe(34);
    expect(titles).not.toContain(official);
    expect(short({number:35,title:official})).toBe(official);
  });
});
