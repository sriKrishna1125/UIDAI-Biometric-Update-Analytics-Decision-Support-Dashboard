document.addEventListener('DOMContentLoaded', function () {
    // Initialize Dashboard
    refreshDashboard();
    populateFilters();

    // Event Listeners
    document.getElementById('state-filter').addEventListener('change', async function (e) {
        refreshDashboard();
    });

    // Theme Toggle Logic
    const themeToggle = document.getElementById('theme-toggle');
    const storageKey = 'theme-preference';

    const getColorPreference = () => {
        if (localStorage.getItem(storageKey))
            return localStorage.getItem(storageKey);
        else
            return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    };

    const setPreference = () => {
        localStorage.setItem(storageKey, theme.value);
        reflectPreference();
    };

    const reflectPreference = () => {
        document.documentElement.setAttribute('data-theme', theme.value);
        const ariaLabel = theme.value === 'dark' ? 'Change to light theme' : 'Change to dark theme';
        themeToggle.setAttribute('aria-label', ariaLabel);
        updateChartTheme();
    };

    const theme = {
        value: getColorPreference(),
    };

    // Initialize theme
    reflectPreference();

    themeToggle.addEventListener('click', (e) => {
        theme.value = theme.value === 'light' ? 'dark' : 'light';
        setPreference();
    });

    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', ({ matches: isLight }) => {
        theme.value = isLight ? 'light' : 'dark';
        setPreference();
    });

    // Modal Logic
    const modal = document.getElementById('dataModal');
    const closeBtn = document.querySelector('.close-btn');

    document.getElementById('preview-download').addEventListener('click', async function () {
        const state = document.getElementById('state-filter').value;
        await openPreviewModal(state);
        modal.style.display = 'block';
    });

    closeBtn.onclick = () => modal.style.display = 'none';
    window.onclick = (event) => {
        if (event.target == modal) modal.style.display = 'none';
    };

    document.getElementById('modal-download').addEventListener('click', generatePDF);

    // Reset Button Logic
    document.getElementById('reset-btn').addEventListener('click', function () {
        document.getElementById('state-filter').value = 'All';
        refreshDashboard();
        console.log("Dashboard reset to default view.");
    });
});

function refreshDashboard() {
    const state = document.getElementById('state-filter').value;
    const query = `?state=${state}`;

    fetchSummary(query);
    fetchTrends(query);
    fetchGeography(query);
}

async function fetchSummary(query) {
    try {
        console.log(`Fetching summary for query: ${query}`);
        const response = await fetch('/api/summary' + query);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        console.log("Summary Data received:", data);

        document.querySelector('#stat-total .value').textContent = (data.total_updates || 0).toLocaleString();
        document.querySelector('#stat-5-17 .value').textContent = (data.total_5_17 || 0).toLocaleString();
        document.querySelector('#stat-17plus .value').textContent = (data.total_17plus || 0).toLocaleString();
        document.querySelector('#stat-states .value').textContent = data.total_states || 0;
    } catch (error) {
        console.error("Error fetching summary:", error);
        alert("Failed to load dashboard data. See console for details.");
    }
}

async function populateFilters() {
    const response = await fetch('/api/filters');
    const data = await response.json();
    const select = document.getElementById('state-filter');
    data.states.forEach(state => {
        const option = document.createElement('option');
        option.value = state;
        option.textContent = state;
        select.appendChild(option);
    });
}

let trendsChart, geoChart, ageChart;

async function fetchTrends(query) {
    const response = await fetch('/api/trends' + query);
    const data = await response.json();

    const ctx = document.getElementById('trendsChart').getContext('2d');
    if (trendsChart) trendsChart.destroy();

    trendsChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.map(d => d.date),
            datasets: [
                {
                    label: 'Age 5-17',
                    data: data.map(d => d.bio_age_5_17),
                    borderColor: '#00f2fe',
                    backgroundColor: 'rgba(0, 242, 254, 0.1)',
                    fill: true,
                    tension: 0.4
                },
                {
                    label: 'Age 17+',
                    data: data.map(d => d.bio_age_17_),
                    borderColor: '#4facfe',
                    backgroundColor: 'rgba(79, 172, 254, 0.1)',
                    fill: true,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#fff' } }
            },
            scales: {
                y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255, 255, 255, 0.05)' } },
                x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255, 255, 255, 0.05)' } }
            }
        }
    });

    updateChartTheme();
}

async function fetchGeography(query) {
    const response = await fetch('/api/geography' + query);
    const data = await response.json();
    const top10 = data.slice(0, 10);
    const state = document.getElementById('state-filter').value;
    // Determine label based on state selection
    const label = state === 'All' ? 'State' : 'District';

    const ctx = document.getElementById('geoChart').getContext('2d');
    if (geoChart) geoChart.destroy();

    // Changing chart title dynamically
    geoChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: top10.map(d => d.state), // The backend sends 'state' key even for districts to simplify mapping, or we could update backend to send 'name'. Backend currently renames district to state.
            datasets: [{
                label: `Total Updates by ${label}`,
                data: top10.map(d => d.total),
                backgroundColor: 'rgba(0, 242, 254, 0.6)',
                borderColor: '#00f2fe',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                title: { display: true, text: `Top 10 ${label}s`, color: '#fff' }
            },
            scales: {
                y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255, 255, 255, 0.05)' } },
                x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255, 255, 255, 0.05)' } }
            }
        }
    });

    renderAgeComparison(data);
}

function renderAgeComparison(data) {
    const total5_17 = data.reduce((acc, d) => acc + (d.bio_age_5_17 || 0), 0);
    const total17plus = data.reduce((acc, d) => acc + (d.bio_age_17_ || 0), 0);

    const ctx = document.getElementById('ageChart').getContext('2d');
    if (ageChart) ageChart.destroy();

    ageChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Age 5-17', 'Age 17+'],
            datasets: [{
                data: [total5_17, total17plus],
                backgroundColor: ['#00f2fe', '#4facfe'],
                hoverOffset: 15
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#fff' }
                }
            }
        }
    });

    updateChartTheme();
}

async function openPreviewModal(state) {
    const response = await fetch(`/api/preview?state=${state}`);
    const data = await response.json();

    document.getElementById('record-count').textContent = `Showing ${Math.min(100, data.length)} out of ${data.length} records`;

    const tbody = document.querySelector('#preview-table tbody');
    tbody.innerHTML = '';

    // Update headers if needed, but for now assuming columns are same

    data.slice(0, 100).forEach(row => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${new Date(row.date).toLocaleDateString()}</td>
            <td>${row.state}</td>
            <td>${row.pincode}</td>
            <td>${row.bio_age_5_17.toLocaleString()}</td>
            <td>${row.bio_age_17_.toLocaleString()}</td>
        `;
        tbody.appendChild(tr);
    });
}

async function generatePDF() {
    const btn = document.getElementById('modal-download');
    const originalText = btn.textContent;
    btn.textContent = 'Generating...';
    btn.disabled = true;

    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        const state = document.getElementById('state-filter').value;
        const regionText = state !== 'All' ? state : 'All India';

        // Header
        doc.setFillColor(126, 34, 206); // Purple
        doc.rect(0, 0, 210, 40, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(22);
        doc.text('Aadhaar Biometric Update Report', 20, 25);
        doc.setFontSize(12);
        doc.text(`Region: ${regionText} | Generated on: ${new Date().toLocaleDateString()}`, 20, 33);

        // Capture Trends Chart
        const trendsCanvas = await html2canvas(document.getElementById('trendsChart'));
        doc.setTextColor(51, 51, 51);
        doc.setFontSize(16);
        doc.text('Biometric Update Trends', 20, 55);
        doc.addImage(trendsCanvas.toDataURL('image/png'), 'PNG', 15, 65, 180, 80);

        // Capture Geo Distribution
        const geoCanvas = await html2canvas(document.getElementById('geoChart'));
        doc.text('Geographic Distribution', 20, 160);
        doc.addImage(geoCanvas.toDataURL('image/png'), 'PNG', 15, 170, 180, 80);

        // New Page for Data Table
        doc.addPage();
        doc.setFillColor(126, 34, 206);
        doc.rect(0, 0, 210, 20, 'F');
        doc.setTextColor(255, 255, 255);
        doc.text('Detailed Data Preview', 20, 13);

        // Simple Table Implementation in PDF
        doc.setTextColor(51, 51, 51);
        let y = 40;
        doc.setFontSize(10);
        doc.text('Date', 20, y);
        doc.text('State', 50, y);
        doc.text('Pincode', 90, y);
        doc.text('Age 5-17', 140, y);
        doc.text('Age 17+', 170, y);
        doc.line(20, y + 2, 190, y + 2);

        const rows = document.querySelectorAll('#preview-table tbody tr');
        y += 10;
        rows.forEach((row, index) => {
            if (index < 20) { // Limit rows in PDF for brevity
                const cells = row.querySelectorAll('td');
                doc.text(cells[0].innerText, 20, y);
                doc.text(cells[1].innerText, 50, y);
                doc.text(cells[2].innerText, 90, y);
                doc.text(cells[3].innerText, 140, y);
                doc.text(cells[4].innerText, 170, y);
                y += 8;
            }
        });

        // Set Filename as StateName.pdf or All_India.pdf
        const safeStateName = state !== 'All' ? state.replace(/[^a-z0-9]/gi, '_') : 'All_India';
        const filename = `${safeStateName}.pdf`;

        console.log(`Saving PDF as: ${filename}`);

        // This method triggers a direct download of the PDF file
        doc.save(filename);

    } catch (error) {
        console.error('PDF Generation failed:', error);
        alert('Failed to generate PDF. Please check the console for details.');
    } finally {
        btn.textContent = originalText;
        btn.disabled = false;
    }
}

function updateChartTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const isLight = currentTheme === 'light';
    const textColor = isLight ? '#1e293b' : '#94a3b8';
    const gridColor = isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255, 255, 255, 0.05)';

    [trendsChart, geoChart, ageChart].forEach(chart => {
        if (chart) {
            if (chart.options.scales) {
                if (chart.options.scales.x) {
                    chart.options.scales.x.ticks.color = textColor;
                    chart.options.scales.x.grid.color = gridColor;
                }
                if (chart.options.scales.y) {
                    chart.options.scales.y.ticks.color = textColor;
                    chart.options.scales.y.grid.color = gridColor;
                }
            }

            if (chart.options.plugins.legend && chart.options.plugins.legend.labels) {
                chart.options.plugins.legend.labels.color = isLight ? '#1e293b' : '#fff';
            }
            if (chart.options.plugins.title) {
                chart.options.plugins.title.color = isLight ? '#1e293b' : '#fff';
            }
            chart.update();
        }
    });
}
