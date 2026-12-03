import { fireEvent,render,screen } from '@testing-library/react';
import { describe,it,expect } from 'vitest';
import MemoryPage from './MemoryPage';
describe('Memoria',()=>{
  it('converts an article and its apartado and reverses the association',()=>{
    render(<MemoryPage userId="memory-test"/>);
    fireEvent.click(screen.getByRole('button',{name:'Calculadora',exact:true}));
    expect(screen.getByText('Artículo 55')).toBeInTheDocument();
    expect(screen.getByText('Apartado 1')).toBeInTheDocument();
    expect(screen.getByText('lila',{exact:true})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Palabras → número'}));
    fireEvent.change(screen.getByPlaceholderText('Ej. lila.té o té + sima'),{target:{value:'lila.té'}});
    expect(screen.getByText('55.1',{exact:true})).toBeInTheDocument();
  });
  it('checks a typed answer and shows legal deadline conditions',()=>{
    render(<MemoryPage userId="memory-practice-test"/>);
    fireEvent.click(screen.getByRole('button',{name:'Entrenamiento',exact:true}));
    fireEvent.change(screen.getByPlaceholderText('Escribe tu respuesta'),{target:{value:'14'}});
    fireEvent.click(screen.getByRole('button',{name:'Comprobar'}));
    expect(screen.getByText('Correcto',{exact:true})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Plazos',exact:true}));
    expect(screen.getByText('10 días hábiles',{exact:true})).toBeInTheDocument();
  });
});
