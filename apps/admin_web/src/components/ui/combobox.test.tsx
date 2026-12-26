import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Combobox } from './combobox';
const options=[{value:'fresh',label:'Fresh'},{value:'pran',label:'PRAN'},{value:'aarong',label:'Aarong'}];
describe('Combobox',()=>{
  it('filters text, selects by keyboard and keeps the explicit value',()=>{
    const select=vi.fn();
    render(<Combobox label="Brand" allLabel="All brands" options={options} value={null} onValueChange={select}/>);
    fireEvent.click(screen.getByRole('button',{name:'Brand: All brands'}));
    const input=screen.getByRole('combobox',{name:'Search brand'});
    fireEvent.change(input,{target:{value:'pr'}});
    expect(screen.getByRole('option',{name:'PRAN'})).toBeInTheDocument();
    expect(screen.queryByRole('option',{name:'Fresh'})).toBeNull();
    fireEvent.keyDown(input,{key:'Enter'});
    expect(select).toHaveBeenCalledWith('pran');
  });
  it('supports a reset choice and a truthful no-match state',()=>{
    const select=vi.fn();render(<Combobox label="Category" allLabel="All categories" options={options} value="fresh" onValueChange={select}/>);
    fireEvent.click(screen.getByRole('button',{name:'Category: Fresh'}));
    const input=screen.getByRole('combobox',{name:'Search category'});
    fireEvent.change(input,{target:{value:'missing'}});
    expect(screen.getByRole('status')).toHaveTextContent('No matching options.');
    fireEvent.change(input,{target:{value:''}});
    fireEvent.click(screen.getByRole('option',{name:'All categories'}));
    expect(select).toHaveBeenCalledWith(null);
  });
});
