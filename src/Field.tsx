import { useState } from 'react';

type FieldProps<T> = {
  value: T;
  format: (value: T) => string;
  parse: (text: string) => T | null;
  onChange: (value: T) => void;
  onKeyDown?: (event: React.KeyboardEvent) => void;
  multiline?: boolean;
};

export function Field<T>({ value, format, parse, onChange, onKeyDown, multiline = false }: FieldProps<T>) {
  const [text, setText] = useState(format(value));
  const [previous, setPrevious] = useState(value);

  if (value !== previous) {
    setPrevious(value);
    const parsed = parse(text);
    if (parsed === null || format(parsed) !== format(value)) {
      setText(format(value));
    }
  }

  function handleChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setText(event.target.value);
    const parsed = parse(event.target.value);
    if (parsed !== null) {
      onChange(parsed);
    }
  }

  const props = {
    className: parse(text) === null ? 'invalid' : undefined,
    value: text,
    spellCheck: false,
    onChange: handleChange,
    onKeyDown,
  };

  return multiline ? <textarea rows={1} {...props} /> : <input type="text" {...props} />;
}

type NumberFieldProps = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
};

const round = (x: number) => Math.round(x * 1000) / 1000;

export function NumberField({ value, onChange, min = -Infinity, max = Infinity }: NumberFieldProps) {
  const isValid = (x: number) => Number.isFinite(x) && min < x && x < max;

  function parse(text: string) {
    const x = text.trim() !== '' ? Number(text) : NaN;
    return isValid(x) ? x : null;
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
      return;
    }
    event.preventDefault();
    const step = event.shiftKey ? 1 : 0.1;
    const next = round(value + (event.key === 'ArrowUp' ? step : -step));
    if (isValid(next)) {
      onChange(next);
    }
  }

  return <Field value={value} format={String} parse={parse} onChange={onChange} onKeyDown={handleKeyDown} />;
}
