import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Project } from '../types';

/**
 * Generates a PDF report by capturing the entire reporting dashboard as an image.
 * This ensures a high-fidelity, WYSIWYG (What You See Is What You Get) export.
 * @param project The current project, used for naming the output file.
 */
export const generatePdfReport = async (project: Project) => {
    const reportElement = document.getElementById('reporting-dashboard-content');
    
    if (!reportElement) {
        console.error("Reporting dashboard element not found for PDF export.");
        throw new Error("Could not find content to export.");
    }

    // Use html2canvas to capture the DOM element.
    // A higher scale factor increases the resolution of the captured image.
    const canvas = await html2canvas(reportElement, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#f3f4f6', // Match the body background color
    });

    const imgData = canvas.toDataURL('image/png');
    
    // Get the dimensions of the captured image and the PDF page.
    const imgWidth = canvas.width;
    const imgHeight = canvas.height;
    
    const doc = new jsPDF({
        orientation: 'p',
        unit: 'pt',
        format: 'a4'
    });

    const pdfPageWidth = doc.internal.pageSize.getWidth();
    const pdfPageHeight = doc.internal.pageSize.getHeight();
    const margin = 40;

    // Calculate the scaled dimensions of the image to fit the PDF width.
    const contentWidth = pdfPageWidth - margin * 2;
    const scaledImgHeight = (imgHeight * contentWidth) / imgWidth;
    const pageContentHeight = pdfPageHeight - margin * 2;

    let heightLeft = scaledImgHeight;
    let yPositionOnImage = 0; // Tracks the Y position of the image slice we're adding

    // Loop to add the image, creating new pages as needed.
    while (heightLeft > 0) {
        // Add a new page if it's not the first one.
        if (yPositionOnImage > 0) {
            doc.addPage();
        }

        // The image is added to each page, but with a negative Y offset
        // to "scroll" through it, revealing the next section.
        doc.addImage(imgData, 'PNG', margin, margin - yPositionOnImage, contentWidth, scaledImgHeight);
        
        yPositionOnImage += pageContentHeight;
        heightLeft -= pageContentHeight;
    }

    doc.save(`CSRA_Report_${project.name.replace(/\s/g, '_')}.pdf`);
};
