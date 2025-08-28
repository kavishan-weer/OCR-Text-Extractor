// Set PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';

const fileInput = document.getElementById('fileInput');
const uploadSection = document.getElementById('uploadSection');
const progressContainer = document.getElementById('progressContainer');
const progressFill = document.getElementById('progressFill');
const status = document.getElementById('status');
const resultsSection = document.getElementById('resultsSection');
const pagesContainer = document.getElementById('pagesContainer');

// Drag and drop functionality
uploadSection.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadSection.classList.add('dragover');
});

uploadSection.addEventListener('dragleave', () => {
    uploadSection.classList.remove('dragover');
});

uploadSection.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadSection.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type === 'application/pdf') {
        handleFile(files[0]);
    } else {
        showError('Please drop a valid PDF file.');
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
    }
});

async function handleFile(file) {
    try {
        showProgress();
        updateStatus('Loading PDF...', 10);

        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
        
        updateStatus(`Processing ${pdf.numPages} pages...`, 20);
        
        pagesContainer.innerHTML = '';
        
        for (let i = 1; i <= pdf.numPages; i++) {
            await processPage(pdf, i, pdf.numPages);
        }

        updateStatus('Extraction complete!', 100);
        showResults();

    } catch (error) {
        console.error('Error processing PDF:', error);
        showError('Error processing PDF: ' + error.message);
        hideProgress();
    }
}

async function processPage(pdf, pageNum, totalPages) {
    try {
        const page = await pdf.getPage(pageNum);
        const scale = 1.5;
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({
            canvasContext: context,
            viewport: viewport
        }).promise;

        const baseProgress = 20 + (pageNum - 1) * (60 / totalPages);
        updateStatus(`Extracting text from page ${pageNum}...`, baseProgress);

        // Convert canvas to blob for Tesseract
        const imageData = canvas.toDataURL('image/png');
        
        const result = await Tesseract.recognize(
            imageData,
            'eng',
            {
                logger: m => {
                    if (m.status === 'recognizing text') {
                        const progress = baseProgress + (m.progress * (60 / totalPages));
                        updateStatus(`Processing page ${pageNum}: ${Math.round(m.progress * 100)}%`, progress);
                    }
                }
            }
        );

        displayPageResult(pageNum, canvas, result.data.text);

    } catch (error) {
        console.error(`Error processing page ${pageNum}:`, error);
        displayPageError(pageNum, error.message);
    }
}

function displayPageResult(pageNum, canvas, text) {
    const pageContainer = document.createElement('div');
    pageContainer.className = 'page-container';

    pageContainer.innerHTML = `
        <div class="page-header">Page ${pageNum}</div>
        <div class="page-preview">
            <canvas class="page-canvas"></canvas>
        </div>
        <div class="extracted-text">
            <h4>Extracted Text:</h4>
            <div class="text-content">${text || 'No text detected on this page.'}</div>
            ${text ? '<button class="copy-btn" onclick="copyText(this)">Copy Text</button>' : ''}
        </div>
    `;

    const pageCanvas = pageContainer.querySelector('.page-canvas');
    const ctx = pageCanvas.getContext('2d');
    pageCanvas.width = canvas.width;
    pageCanvas.height = canvas.height;
    ctx.drawImage(canvas, 0, 0);

    pagesContainer.appendChild(pageContainer);
}

function displayPageError(pageNum, error) {
    const pageContainer = document.createElement('div');
    pageContainer.className = 'page-container';
    pageContainer.innerHTML = `
        <div class="page-header">Page ${pageNum}</div>
        <div class="error">Error processing page: ${error}</div>
    `;
    pagesContainer.appendChild(pageContainer);
}

function copyText(button) {
    const textContent = button.previousElementSibling.textContent;
    navigator.clipboard.writeText(textContent).then(() => {
        const originalText = button.textContent;
        button.textContent = 'Copied!';
        button.style.background = '#059669';
        setTimeout(() => {
            button.textContent = originalText;
            button.style.background = '#10b981';
        }, 2000);
    });
}

function showProgress() {
    progressContainer.style.display = 'block';
    resultsSection.style.display = 'none';
    uploadSection.classList.add('processing');
}

function hideProgress() {
    progressContainer.style.display = 'none';
    uploadSection.classList.remove('processing');
}

function showResults() {
    hideProgress();
    resultsSection.style.display = 'block';
}

function updateStatus(message, progress) {
    status.textContent = message;
    progressFill.style.width = progress + '%';
}

function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error';
    errorDiv.textContent = message;
    
    // Remove existing errors
    const existingErrors = document.querySelectorAll('.error');
    existingErrors.forEach(error => error.remove());
    
    uploadSection.after(errorDiv);
    
    setTimeout(() => {
        errorDiv.remove();
    }, 5000);
}