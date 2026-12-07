// @vitest-environment jsdom
import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {GoldWorkspaceHeader} from './GoldWorkspaceHeader';
afterEach(cleanup);
describe('Persistent GOLD workspace header',()=>{
 it('keeps the same header when advancing through the three phases and exposes only the active step',()=>{
  const onExit=vi.fn(),view=render(<GoldWorkspaceHeader phase="reading" topic={1} disabled={false} onExit={onExit}/>);
  const header=screen.getByTestId('gold-workspace-header');
  expect(screen.getByText('Estudio').closest('li')).toHaveAttribute('aria-current','step');
  view.rerender(<GoldWorkspaceHeader phase="practice" topic={1} disabled={false} onExit={onExit}/>);
  expect(screen.getByTestId('gold-workspace-header')).toBe(header);
  expect(screen.getByText('Práctica').closest('li')).toHaveAttribute('aria-current','step');
  view.rerender(<GoldWorkspaceHeader phase="feedback" topic={1} disabled onExit={onExit}/>);
  expect(screen.getByTestId('gold-workspace-header')).toBe(header);
  expect(screen.getByText('Comprobación').closest('li')).toHaveAttribute('aria-current','step');
  fireEvent.click(screen.getByRole('button',{name:'Salir de GOLD'}));expect(onExit).not.toHaveBeenCalled();
 });
});
