import React, { useState, useEffect } from 'react';

interface MoneyInputProps {
  value: number;
  onChange: (value: number) => void;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  title?: string;
}

const MoneyInput: React.FC<MoneyInputProps> = ({ value, onChange, className = "", placeholder, disabled, title }) => {
  // Convert dollars to millions for display
  // If value is 0, we show 0. If it's undefined/null, show empty.
  const toMillions = (val: number) => (val === undefined || val === null || isNaN(val)) ? '' : String(Number((val / 1_000_000).toFixed(6)).toString()); // Handle precision to avoid long floats
  
  const [localValue, setLocalValue] = useState(toMillions(value));

  useEffect(() => {
    // Sync local state with prop value if they drift significantly
    // This allows external updates (like import) to work, while preventing cursor jumping during typing
    const currentFloat = parseFloat(localValue);
    const incomingMillions = value / 1_000_000;
    
    // If input is empty and value is 0, we can leave it (or set to 0 if preferred). 
    // Here we sync if the difference is real.
    if (localValue === '' && (value === 0 || value === undefined)) return;

    if (isNaN(currentFloat) || Math.abs(currentFloat - incomingMillions) > 1e-6) {
        setLocalValue(toMillions(value));
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    setLocalValue(newVal);
    
    const parsed = parseFloat(newVal);
    if (!isNaN(parsed)) {
      onChange(parsed * 1_000_000);
    } else {
       if (newVal === '') onChange(0);
    }
  };

  return (
    <div className="relative rounded-md shadow-sm w-full">
      <input
        type="number"
        step="0.01"
        value={localValue}
        onChange={handleChange}
        placeholder={placeholder}
        disabled={disabled}
        title={title}
        className={`${className} pr-8`} 
      />
      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
        <span className="text-gray-500 sm:text-sm font-semibold">M</span>
      </div>
    </div>
  );
};

export default MoneyInput;
