
import React, { useRef } from 'react';
import { ArrowDownTrayIcon } from './icons';

interface DataImporterProps {
    onImportRiskCSV: (data: string) => void;
    onImportProjectZip: (data: ArrayBuffer) => void;
}

const DataImporter: React.FC<DataImporterProps> = ({ onImportRiskCSV, onImportProjectZip }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();

        if (file.name.toLowerCase().endsWith('.zip')) {
             reader.onload = (e) => {
                if (e.target?.result instanceof ArrayBuffer) {
                    onImportProjectZip(e.target.result);
                }
            };
            reader.readAsArrayBuffer(file);
        } else {
            // Assume CSV or Text
            reader.onload = (e) => {
                const text = e.target?.result;
                if (typeof text === 'string') {
                    onImportRiskCSV(text);
                }
            };
            reader.readAsText(file);
        }

        // Reset input to allow re-uploading same file
        event.target.value = '';
    };

    const handleClick = () => {
        fileInputRef.current?.click();
    };

    return (
        <div>
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                accept=".csv, .zip"
            />
            <button
                onClick={handleClick}
                className="flex items-center px-4 py-2 bg-accent text-white text-sm font-medium rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent"
                title="Import a Risk Register (.csv) or a Full Project Configuration (.zip)"
            >
                <ArrowDownTrayIcon className="w-5 h-5 mr-2 transform rotate-180" />
                Import Data
            </button>
        </div>
    );
};

export default DataImporter;