// ==========================================
// FIREBASE CONFIGURATION SECTION
// ==========================================
// PASTE YOUR FIREBASE CONFIGURATION HERE
// 1. Go to Firebase Console > Project Settings > General > Your Apps
// 2. Select "Config" radio button
// 3. Copy the firebaseConfig object and paste it below replacing the placeholder
// ==========================================

const firebaseConfig = {
    // REPLACE THIS SECTION WITH YOUR ACTUAL CONFIG
    apiKey: "AIzaSyD_zGZvEVE1VGkLeUuWJmUHPKMvEFxC_Yc",
    authDomain: "vasantham-53c0a.firebaseapp.com",
    projectId: "vasantham-53c0a",
    storageBucket: "vasantham-53c0a.firebasestorage.app",
    messagingSenderId: "493177877122",
    appId: "1:493177877122:web:73d00b2613ba806c7e7a9b"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const COLLECTION_NAME = 'customers';

// ==========================================
// APPLICATION LOGIC
// ==========================================

class App {
    constructor() {
        this.entries = []; // Local cache of data for rendering
        this.editingId = null;
        this.init();
    }

    init() {
        this.cacheDOM();
        this.bindEvents();
        this.startClock();
        this.setupNavigation();
        this.setupRealtimeListener(); // Start listening to Firebase
        this.setupNetworkStatus();
        this.setupModal();
        this.setupWorkflowAlert();

        // Start on Home Page
        this.navigateToSection('home');
    }

    cacheDOM() {
        this.form = document.getElementById('billing-form');
        this.tableBody = document.querySelector('#records-table tbody');
        this.searchName = document.getElementById('search-name');
        this.searchSerial = document.getElementById('search-serial');
        this.printArea = document.getElementById('print-area');
        this.toastContainer = document.getElementById('toast-container');

        this.inputs = {
            id: document.getElementById('entry-id'),
            name: document.getElementById('customer-name'),
            address: document.getElementById('customer-address'),
            secondParty: document.getElementById('second-party'),
            location: document.getElementById('property-location'),
            otherLocation: document.getElementById('other-property-location'),
            type: document.getElementById('deed-type'),
            otherType: document.getElementById('other-deed-type'),
            value: document.getElementById('doc-value'),
            fees: document.getElementById('writer-fees'),
            feesWords: document.getElementById('fees-words'),
            sro: document.getElementById('sro-office'),
            otherSro: document.getElementById('other-sro-office')
        };

        // Export Elements
        this.exportBtn = document.getElementById('download-records-btn');
        this.clearFiltersBtn = document.getElementById('clear-filters-btn');

    }

    bindEvents() {
        this.form.addEventListener('submit', this.handleSubmit.bind(this));
        document.getElementById('clear-btn').addEventListener('click', this.resetForm.bind(this));
        document.getElementById('save-print-btn').addEventListener('click', this.handleSaveAndPrint.bind(this));
        this.searchName.addEventListener('input', this.handleSearch.bind(this));
        this.searchSerial.addEventListener('input', this.handleSearch.bind(this));

        // Table Actions
        this.tableBody.addEventListener('click', (e) => {
            const btn = e.target.closest('.action-btn');
            if (!btn) return;

            e.preventDefault();
            e.stopPropagation();

            const id = btn.dataset.id;
            console.log('Action Button Clicked:', {
                action: btn.className,
                id: id,
                classList: btn.classList.toString()
            });

            if (btn.classList.contains('edit')) this.editEntry(id);
            if (btn.classList.contains('delete')) {
                console.log('Triggering deleteEntry for ID:', id);
                this.deleteEntry(id);
            }
            if (btn.classList.contains('print')) this.printEntry(id);
        });

        // Auto-calculate fees
        this.inputs.value.addEventListener('input', this.calculateFees.bind(this));
        this.inputs.value.addEventListener('blur', this.calculateFees.bind(this));

        // Handle Deed Type Change
        this.inputs.type.addEventListener('change', (e) => {
            this.handleTypeChange();
            this.calculateFees();
        });

        // Handle SRO Change
        this.inputs.sro.addEventListener('change', this.handleSroChange.bind(this));

        // Handle Location Change
        this.inputs.location.addEventListener('change', this.handleLocationChange.bind(this));

        // Export Events
        this.exportBtn.addEventListener('click', this.exportToPDF.bind(this));
        this.clearFiltersBtn.addEventListener('click', this.clearFilters.bind(this));

        // Handle Manual Fees Input
        this.inputs.fees.addEventListener('input', this.handleFeesInput.bind(this));
    }

    setupNetworkStatus() {
        window.addEventListener('online', () => this.showToast('You are back online!', 'success'));
        window.addEventListener('offline', () => this.showToast('You are offline. Changes will sync when online.', 'info'));
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        let icon = 'ℹ️';
        if (type === 'success') icon = '✅';
        if (type === 'error') icon = '❌';

        toast.innerHTML = `
            <span class="toast-icon">${icon}</span>
            <span class="toast-message">${message}</span>
        `;

        this.toastContainer.appendChild(toast);

        // Trigger animation
        requestAnimationFrame(() => {
            toast.classList.add('show');
        });

        // Remove after 3 seconds
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                toast.remove();
            }, 300);
        }, 3000);
    }

    // ==========================================
    // FIREBASE INTEGRATION
    // ==========================================

    setupRealtimeListener() {
        // Listen for changes in the 'customers' collection
        // Order by serialNo descending (newest first)
        db.collection(COLLECTION_NAME).orderBy('serialNo', 'desc')
            .onSnapshot((snapshot) => {
                this.entries = [];
                snapshot.forEach((doc) => {
                    this.entries.push({
                        id: doc.id,
                        ...doc.data()
                    });
                });
                this.renderTable();
            }, (error) => {
                console.error("Error getting documents: ", error);
                // Show specific error in the table
                let msg = 'Error: Please check your Firebase Configuration in app.js';
                if (error.code === 'permission-denied') {
                    msg = 'Error: Permission Denied. Please unlock your database rules (See FIX_DATABASE_RULES.md)';
                } else if (error.code === 'project-not-found') {
                    msg = 'Error: Project Not Found. Check your Project ID in app.js';
                }
                this.tableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 2rem; color: #ef4444; font-weight: bold;">${msg} <br><span style="font-size: 0.8em; font-weight: normal;">(${error.code})</span></td></tr>`;
                this.showToast('Failed to load data. Check console for details.', 'error');
            });
    }

    async processFormSubmit() {
        const rawValue = this.parseCurrency(this.inputs.value.value);

        // Validation
        if (isNaN(rawValue)) {
            this.showToast('Please enter a valid number for Document Value', 'error');
            return null;
        }

        // Validate Fees
        const fees = parseFloat(this.inputs.fees.value) || 0;
        if (fees <= 0) {
            this.showToast('Fees cannot be zero.', 'error');
            return null;
        }

        let type = this.inputs.type.value;
        if (type === 'others') {
            type = this.inputs.otherType.value;
        }

        let sro = this.inputs.sro.value;
        if (sro === 'others') {
            sro = this.inputs.otherSro.value;
        }

        let location = this.inputs.location.value;
        if (location === 'others') {
            location = this.inputs.otherLocation.value;
        }

        const data = {
            name: this.inputs.name.value,
            address: this.inputs.address.value,
            secondParty: this.inputs.secondParty.value,
            location: location,
            type: type,
            sro: sro,
            value: rawValue,
            fees: this.inputs.fees.value,
            feesWords: this.inputs.feesWords.textContent,
            date: new Date().toLocaleDateString('en-IN')
        };

        try {
            let id;
            let finalData;

            if (this.editingId) {
                // Update existing
                await db.collection(COLLECTION_NAME).doc(this.editingId).update(data);
                id = this.editingId;
                // Merge with existing ID for consistency
                finalData = { ...data, id: id, serialNo: this.entries.find(e => e.id === id)?.serialNo };
                this.showToast('Entry updated successfully!', 'success');
            } else {
                // Create new
                const currentMax = this.entries.length > 0
                    ? Math.max(...this.entries.map(e => e.serialNo || 0))
                    : 0;

                const maxSerial = Math.max(currentMax, 1633);

                const newSerial = maxSerial + 1;

                // Add serial to data
                finalData = { ...data, serialNo: newSerial };

                const docRef = await db.collection(COLLECTION_NAME).add({
                    ...finalData,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                id = docRef.id;
                finalData.id = id;
                this.showToast('Entry saved successfully!', 'success');
            }

            this.resetForm();
            return { id, data: finalData };
        } catch (error) {
            console.error("Error saving document: ", error);
            let errorMsg = error.message;
            if (error.code === 'permission-denied') {
                errorMsg = "Permission Denied! You must unlock your Database Rules in Firebase Console.";
            }
            this.showToast("Error saving data: " + errorMsg, 'error');
            return null;
        }
    }

    setupModal() {
        this.modal = document.getElementById('confirmation-modal');
        this.modalCancelBtn = document.getElementById('modal-cancel-btn');
        this.modalConfirmBtn = document.getElementById('modal-confirm-btn');
        this.pendingDeleteId = null;

        this.modalCancelBtn.addEventListener('click', () => {
            this.closeModal();
        });

        this.modalConfirmBtn.addEventListener('click', () => {
            if (this.pendingDeleteId) {
                this.performDelete(this.pendingDeleteId);
            }
        });

        // Close on outside click
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) {
                this.closeModal();
            }
        });
    }

    openModal(id) {
        this.pendingDeleteId = id;
        this.modal.classList.remove('hidden-modal');
        // Small delay to allow display:block to apply before opacity transition
        requestAnimationFrame(() => {
            this.modal.classList.add('show');
        });
    }

    closeModal() {
        this.modal.classList.remove('show');
        setTimeout(() => {
            this.modal.classList.add('hidden-modal');
            this.pendingDeleteId = null;
        }, 300);
    }

    deleteEntry(id) {
        if (!id) {
            this.showToast('Error: Invalid Record ID', 'error');
            return;
        }
        this.openModal(id);
    }

    async performDelete(id) {
        try {
            this.modalConfirmBtn.disabled = true;
            this.modalConfirmBtn.textContent = 'Deleting...';

            await db.collection(COLLECTION_NAME).doc(id).delete();

            this.showToast('Record deleted successfully', 'success');
            this.closeModal();
        } catch (error) {
            console.error("Error removing document: ", error);
            this.showToast("Error deleting: " + error.message, 'error');
            this.closeModal();
        } finally {
            this.modalConfirmBtn.disabled = false;
            this.modalConfirmBtn.textContent = 'Delete';
        }
    }

    // ==========================================
    // UI HELPER METHODS (Unchanged Logic)
    // ==========================================

    handleTypeChange() {
        const type = this.inputs.type.value;

        if (type === 'others') {
            this.inputs.otherType.style.display = 'block';
            this.inputs.otherType.required = true;
            this.inputs.otherType.focus();
        } else {
            this.inputs.otherType.style.display = 'none';
            this.inputs.otherType.required = false;
        }

        // Make value optional for Will
        if (type === 'Will') {
            this.inputs.value.required = false;
            this.inputs.value.placeholder = 'Optional for Will';
        } else {
            this.inputs.value.required = true;
            this.inputs.value.placeholder = 'Enter value';
        }

        // Handle Fees Editable State
        if (type === 'others') {
            this.inputs.fees.removeAttribute('readonly');
            this.inputs.fees.placeholder = 'Enter Fees (Max 400)';
        } else {
            this.inputs.fees.setAttribute('readonly', true);
            this.inputs.fees.placeholder = 'Auto-calculated';
        }
    }

    handleLocationChange() {
        const location = this.inputs.location.value;

        // Handle "Others" input visibility
        if (location === 'others') {
            this.inputs.otherLocation.style.display = 'block';
            this.inputs.otherLocation.required = true;
            this.inputs.otherLocation.focus();
        } else {
            this.inputs.otherLocation.style.display = 'none';
            this.inputs.otherLocation.required = false;
        }

        // Auto-fill SRO Logic
        const joint1Locations = [
            "Mappadukai", "Mayiladuthurai", "Moovalur", "Needoor", "Pattamangalam",
            "Sitharkadu", "Thiruindalur", "Vellalakaram", "Ward 1", "Ward 2",
            "Ward 3", "Ward 4", "Ward 5", "Ward 6", "Ward 7", "Ward 8", "Ward 9"
        ];

        const joint2Locations = [
            "Agarathanoor", "Agaravallam", "Aiwanallur", "Akarakeerangudi", "Anantha Thandavapuram",
            "Arivaloor", "Arumozhi Devan", "Aruvapadi", "Asikadu", "Atthur (18)", "Budangudi",
            "Chitamali", "Chozham Pettai", "Edakudi", "Elanthopu", "Kadakkam", "Kadakkam (5) (M)",
            "Kadalangudi", "KADUVAIKUDI", "Kali-1", "Kanganam Puthur", "Kappoor", "Kazhanivasal",
            "Keelamaruthanatha Nallur", "Kesingan", "Kiliyanoor", "Kiloy", "Kodangudi", "Kondathur",
            "Korkkai", "Kovangudi", "Kozhaiyur", "Kurichy", "Maharajapuram", "Managudi", "Manalmedu",
            "Manganallur", "Mannampanthal", "Maraiyur", "Melanallur", "Mozhaiyur", "Mudikandanallur",
            "Naivasal", "Nallathukudi", "Namachchivayapuram", "Natham", "Pagasalai", "Pagasalai",
            "Pandaravadai", "Pandur", "Pattavarithi", "Perampur", "Peruncherry", "Ponmasanallur",
            "Ponnur", "Porumpur", "Rajasuriyan Pettai", "Sarbogi rajapuram", "Sengudi", "Seruthiyur",
            "Sethur", "Thalinairu", "Tharumathanapuram", "Thathangudi", "Thazhancheri", "Thiruchchitrambalam",
            "Thirumangaichery", "Thirunal Kondacherry", "Thiruvalaputhur", "Uluthukkuppai",
            "Vanathi Rajapuram", "Vannikodi", "Varadhampattu", "Vazhuvur", "Villiyanallur"
        ];

        if (joint1Locations.includes(location)) {
            this.inputs.sro.value = "Mayiladuthurai Joint - 1 SRO";
            this.handleSroChange(); // Trigger change handler to hide/show other input if needed
        } else if (joint2Locations.includes(location)) {
            this.inputs.sro.value = "Mayiladuthurai Joint - 2 SRO";
            this.handleSroChange();
        }
        // If "others" or unlisted, do not auto-fill
    }

    handleSroChange() {
        const sro = this.inputs.sro.value;
        if (sro === 'others') {
            this.inputs.otherSro.style.display = 'block';
            this.inputs.otherSro.required = true;
            this.inputs.otherSro.focus();
        } else {
            this.inputs.otherSro.style.display = 'none';
            this.inputs.otherSro.required = false;
        }
    }

    handleFeesInput() {
        let val = parseFloat(this.inputs.fees.value) || 0;

        if (val > 400) {
            val = 400;
            this.inputs.fees.value = 400;
            this.showToast('Maximum allowed fee is 400', 'info');
        }

        // Update words
        if (val > 0) {
            this.inputs.feesWords.textContent = this.numberToWords(val) + ' Rupees Only';
        } else {
            this.inputs.feesWords.textContent = '';
        }
    }

    calculateFees() {
        const valueStr = this.inputs.value.value;
        const value = this.parseCurrency(valueStr);
        const type = this.inputs.type.value;

        // If value is missing, only proceed if it's 'Will' (where value is optional)
        if ((!value || isNaN(value)) && type !== 'Will') {
            this.inputs.fees.value = '';
            this.inputs.feesWords.textContent = '';
            return;
        }

        // If type is 'others', do not auto-calculate (user enters manually)
        if (type === 'others') {
            return;
        }

        let fees = 0;

        // Group 1: Value Based (Sale Deed, Settlement Deed, Release Deed)
        const valueBasedTypes = ['Sale Deed', 'Settlement Deed', 'Release Deed'];

        // Group 2: Fixed 50 (Cancellation Deed, Will, Receipt)
        const fixed50Types = ['Cancellation Deed', 'Will', 'Receipt'];

        // Group 3: Fixed 100 (Power Deed, Deposit Deed)
        const fixed100Types = ['Power Deed', 'Deposit Deed'];

        if (valueBasedTypes.includes(type)) {
            if (value <= 10000) {
                fees = 50;
            } else if (value <= 50000) {
                fees = 100;
            } else if (value <= 100000) {
                fees = 150;
            } else if (value <= 200000) {
                fees = 200;
            } else if (value <= 500000) {
                fees = 300;
            } else {
                fees = 400;
            }
        } else if (fixed50Types.includes(type)) {
            fees = 50;
        } else if (fixed100Types.includes(type)) {
            fees = 100;
        } else {
            fees = 0;
        }

        this.inputs.fees.value = fees;
        this.inputs.feesWords.textContent = this.numberToWords(fees) + ' Rupees Only';
    }

    parseCurrency(str) {
        if (!str) return 0;
        return parseFloat(str.toString().replace(/[^0-9.]/g, '')) || 0;
    }

    numberToWords(num) {
        const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
        const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

        if ((num = num.toString()).length > 9) return 'overflow';
        const n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
        if (!n) return;
        let str = '';
        str += (n[1] != 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
        str += (n[2] != 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
        str += (n[3] != 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
        str += (n[4] != 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
        str += (n[5] != 0) ? ((str != '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) : '';
        return str;
    }

    async handleSaveAndPrint() {
        if (this.form.checkValidity()) {
            const result = await this.processFormSubmit();
            if (result && result.id) {
                // Print immediately using the returned data
                this.printEntry(result.id, result.data);
            }
        } else {
            this.form.reportValidity();
            this.showToast('Please fill in all required fields', 'error');
        }
    }

    handleSubmit(e) {
        e.preventDefault();
        this.processFormSubmit();
    }

    editEntry(id) {
        const entry = this.entries.find(e => e.id === id);
        if (!entry) return;

        this.editingId = id;
        this.inputs.id.value = entry.id;
        this.inputs.name.value = entry.name;
        this.inputs.address.value = entry.address || '';
        this.inputs.secondParty.value = entry.secondParty || '';
        this.inputs.secondParty.value = entry.secondParty || '';
        this.inputs.secondParty.value = entry.secondParty || '';

        // Handle Location
        const locationOptions = Array.from(this.inputs.location.options).map(o => o.value);
        if (entry.location && locationOptions.includes(entry.location)) {
            this.inputs.location.value = entry.location;
            this.inputs.otherLocation.style.display = 'none';
            this.inputs.otherLocation.required = false;
        } else {
            this.inputs.location.value = 'others';
            this.inputs.otherLocation.value = entry.location;
            this.inputs.otherLocation.style.display = 'block';
            this.inputs.otherLocation.required = true;
        }

        // Handle SRO
        const sroOptions = Array.from(this.inputs.sro.options).map(o => o.value);
        if (entry.sro && sroOptions.includes(entry.sro)) {
            this.inputs.sro.value = entry.sro;
            this.inputs.otherSro.style.display = 'none';
            this.inputs.otherSro.required = false;
        } else if (entry.sro) {
            this.inputs.sro.value = 'others';
            this.inputs.otherSro.value = entry.sro;
            this.inputs.otherSro.style.display = 'block';
            this.inputs.otherSro.required = true;
        } else {
            this.inputs.sro.selectedIndex = 0;
            this.inputs.otherSro.style.display = 'none';
        }


        // Handle type
        const options = Array.from(this.inputs.type.options).map(o => o.value);
        if (options.includes(entry.type)) {
            this.inputs.type.value = entry.type;
            this.inputs.otherType.style.display = 'none';
            this.inputs.otherType.required = false;
        } else {
            this.inputs.type.value = 'others';
            this.inputs.otherType.value = entry.type;
            this.inputs.otherType.style.display = 'block';
            this.inputs.otherType.required = true;
        }

        // Set required state for Will
        if (entry.type === 'Will') {
            this.inputs.value.required = false;
            this.inputs.value.placeholder = 'Optional for Will';
        } else {
            this.inputs.value.required = true;
            this.inputs.value.placeholder = 'Enter value';
        }

        // Format value for display
        const formatted = new Intl.NumberFormat('en-IN').format(entry.value);
        this.inputs.value.value = formatted;

        // Trigger calculation
        this.calculateFees();

        // Scroll to form
        this.form.scrollIntoView({ behavior: 'smooth' });
        document.getElementById('save-btn').textContent = 'Update Entry';
        this.showToast('Editing entry #' + entry.serialNo, 'info');
    }

    resetForm() {
        this.form.reset();
        this.editingId = null;
        this.inputs.id.value = '';
        this.inputs.feesWords.textContent = '';
        this.inputs.secondParty.value = '';

        this.inputs.location.value = '';
        this.inputs.otherLocation.value = '';
        this.inputs.otherLocation.style.display = 'none';
        this.inputs.otherLocation.required = false;

        this.inputs.otherType.style.display = 'none';
        this.inputs.otherType.required = false;


        this.inputs.otherSro.value = '';
        this.inputs.otherSro.style.display = 'none';
        this.inputs.otherSro.required = false;

        // Reset value field state
        this.inputs.value.required = true;
        this.inputs.value.placeholder = 'Enter value';

        document.getElementById('save-btn').textContent = 'Save Entry';
    }

    renderTable(nameQuery = '', serialQuery = '') {
        const filtered = this.entries.filter(entry => {
            const matchesName = !nameQuery || (entry.name && entry.name.toLowerCase().includes(nameQuery.toLowerCase()));
            const matchesSerial = !serialQuery || (entry.serialNo && entry.serialNo.toString().includes(serialQuery));
            return matchesName && matchesSerial;
        });

        if (filtered.length === 0) {
            this.tableBody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 2rem;">No records found</td></tr>';
            return;
        }

        this.tableBody.innerHTML = filtered.map(entry => `
            <tr>
                <td><span class="serial-badge">#${entry.serialNo}</span></td>
                <td>${entry.date}</td>
                <td><div class="fw-bold">${entry.name}</div><div class="text-muted text-sm">${entry.address || ''}</div></td>
                <td>${entry.secondParty || '-'}</td>
                <td>${entry.location}</td>
                <td><span class="type-badge">${entry.type}</span></td>
                <td>₹${parseFloat(entry.value).toLocaleString('en-IN')}</td>
                <td>
                    <div class="action-buttons">
                        <button type="button" class="action-btn edit" data-id="${entry.id}" title="Edit">✎</button>
                        <button type="button" class="action-btn print" data-id="${entry.id}" title="Print">🖨️</button>
                        <button type="button" class="action-btn delete" data-id="${entry.id}" title="Delete">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    handleSearch() {
        const nameQuery = this.searchName.value;
        const serialQuery = this.searchSerial.value;
        this.renderTable(nameQuery, serialQuery);
    }

    printEntry(id, data = null) {
        // Use provided data or fallback to finding it in entries
        const entry = data || this.entries.find(e => e.id === id);

        if (!entry) {
            this.showToast("Record not found or not yet synced. Please try again in a moment.", 'error');
            return;
        }

        const template = this.generateReceiptHTML(entry);
        this.printArea.innerHTML = `<div class="print-page">${template}</div><div class="print-page">${template}</div>`;

        window.print();
    }

    generateReceiptHTML(entry) {
        return `
            <div class="form-g-container" style="font-family: 'Times New Roman', Times, serif; color: black;">
                <div class="form-header" style="text-align: center; margin-bottom: 2rem;">
                    <h1 style="text-decoration: underline; font-weight: bold; font-size: 24px; margin: 0;">FORM - "G"</h1>
                </div>
                
                <div class="form-meta-row" style="display: flex; justify-content: space-between; margin-bottom: 2rem; font-size: 16px; font-weight: bold;">
                    <div class="meta-left">S.No. ${entry.serialNo}</div>
                    <div class="meta-center">(See rule No. (14)3)</div>
                    <div class="meta-right">Date : ${entry.date}</div>
                </div>

                <div class="form-body" style="font-size: 18px; line-height: 2;">
                    <p class="declaration-text" style="text-align: justify; margin-bottom: 2rem;">
                        Received from Mr./Mrs. <strong>${entry.name}</strong>, Residing at <strong>${entry.address || ''}</strong>. 
                        a sum of <strong>Rs. ${entry.fees}/-</strong> (<strong>${entry.feesWords}</strong>) 
                        being the charges for writing/Drafted the Document.
                    </p>

                    <div class="details-section" style="margin-left: 0;">
                        <h3 style="font-weight: bold; margin-bottom: 1rem; font-size: 18px;">Details :-</h3>
                        
                        <div class="detail-row" style="margin-bottom: 0.5rem; display: flex;">
                            <span class="detail-label" style="width: 200px;">Deed Type</span>
                            <span class="detail-sep" style="margin-right: 10px;">:</span>
                            <span class="detail-val"><strong>${entry.type}</strong></span>
                        </div>
                        
                        <div class="detail-row" style="margin-bottom: 0.5rem; display: flex;">
                            <span class="detail-label" style="width: 200px;">Value</span>
                            <span class="detail-sep" style="margin-right: 10px;">:</span>
                            <span class="detail-val"><strong>${parseFloat(entry.value).toLocaleString('en-IN')}/-</strong></span>
                        </div>

                        <div class="detail-row" style="margin-bottom: 0.5rem; display: flex;">
                            <span class="detail-label" style="width: 200px;">Second Party</span>
                            <span class="detail-sep" style="margin-right: 10px;">:</span>
                            <span class="detail-val"><strong>${entry.secondParty || '-'}</strong></span>
                        </div>

                        <div class="detail-row" style="margin-bottom: 0.5rem; display: flex;">
                            <span class="detail-label" style="width: 200px;">Property Location</span>
                            <span class="detail-sep" style="margin-right: 10px;">:</span>
                            <span class="detail-val"><strong>${entry.location}</strong></span>
                        </div>

                        <div class="detail-row" style="margin-bottom: 0.5rem; display: flex;">
                            <span class="detail-label" style="width: 200px;">Sub-Registrar Office</span>
                            <span class="detail-sep" style="margin-right: 10px;">:</span>
                            <span class="detail-val"><strong>${entry.sro || ''}</strong></span>
                        </div>
                    </div>
                </div>

                <div class="form-footer" style="margin-top: 5rem; display: flex; justify-content: space-between; align-items: flex-start;">
                    <div class="signature-section customer-sig" style="text-align: left;">
                        <div style="border-top: 1px solid black; width: 250px; margin-bottom: 5px;"></div>
                        <p class="sig-title" style="font-weight: bold;">Signature of ${entry.name}</p>
                    </div>
                    
                    <div class="signature-section" style="text-align: right; margin-top: 3rem;">
                        <div style="border-top: 1px solid black; width: 250px; margin-left: auto; margin-bottom: 5px;"></div>
                        <p class="sig-title" style="font-weight: bold; margin-bottom: 10px;">Signature of License Holder</p>
                        <div class="license-details" style="line-height: 1.5;">
                            <p class="name" style="font-size: 20px; font-weight: bold; margin-bottom: 5px;">T.Selvanesan,</p>
                            <p style="font-weight: bold; margin-bottom: 5px;">Document Writer</p>
                            <p style="font-weight: bold; margin-bottom: 5px;">License No. B61/MDI/92</p>
                            <p style="font-weight: bold; margin-bottom: 5px;">Cholampettai - 609003,</p>
                            <p style="font-weight: bold; margin-bottom: 5px;">Mayiladuthurai Taluk & DT.</p>
                            <p class="cell" style="font-weight: bold;">Cell No. 9443131262.</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    setupNavigation() {
        const navButtons = document.querySelectorAll('.nav-btn');
        const featureCards = document.querySelectorAll('.feature-card');
        const logo = document.getElementById('app-logo');

        // Logo Navigation
        if (logo) {
            logo.addEventListener('click', () => {
                this.navigateToSection('home');
            });
        }

        // Button Navigation
        navButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.target;
                this.navigateToSection(target);
            });
        });

        // Card Navigation
        featureCards.forEach(card => {
            card.addEventListener('click', () => {
                const target = card.dataset.navigate;
                this.navigateToSection(target);
            });
        });
    }

    navigateToSection(sectionId) {
        // Hide all sections
        document.querySelectorAll('section').forEach(section => {
            section.classList.remove('active-section');
            section.classList.add('hidden-section');
        });

        // Show target section
        const targetSection = document.getElementById(sectionId);
        if (targetSection) {
            targetSection.classList.remove('hidden-section');
            targetSection.classList.add('active-section');
        }

        // Update active nav button
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.target === sectionId) {
                btn.classList.add('active');
            }
        });
    }

    startClock() {
        const updateTime = () => {
            const now = new Date();

            // Update Time
            const timeString = now.toLocaleTimeString('en-US', {
                hour12: true,
                hour: 'numeric',
                minute: '2-digit',
                second: '2-digit'
            });
            const timeEl = document.getElementById('current-time');
            if (timeEl) timeEl.textContent = timeString;

            // Update Date
            const dateString = now.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
            const dateEl = document.getElementById('current-date');
            if (dateEl) dateEl.textContent = dateString;

            // Update Greeting
            const hour = now.getHours();
            let greeting = 'Welcome Back';
            if (hour < 12) greeting = 'Good Morning';
            else if (hour < 18) greeting = 'Good Afternoon';
            else greeting = 'Good Evening';

            const greetingEl = document.getElementById('greeting');
            if (greetingEl) greetingEl.textContent = greeting;
        };

        updateTime();
        setInterval(updateTime, 1000);
    }

    // Export Functionality
    clearFilters() {
        this.searchName.value = '';
        this.searchSerial.value = '';
        this.renderTable();
    }

    exportToPDF() {
        const nameQuery = this.searchName.value;
        const serialQuery = this.searchSerial.value;

        const filteredEntries = this.entries.filter(entry => {
            const matchesName = !nameQuery || (entry.name && entry.name.toLowerCase().includes(nameQuery.toLowerCase()));
            const matchesSerial = !serialQuery || (entry.serialNo && entry.serialNo.toString().includes(serialQuery));
            return matchesName && matchesSerial;
        });


        if (filteredEntries.length === 0) {
            this.showToast('No records found matching your search.', 'info');
            return;
        }

        this.showToast('Generating PDF...', 'info');

        // Generate PDF Content
        // We wrap everything in a container with explicit black text and white background
        // to prevent dark mode styles (white text) from making the PDF content invisible.
        const content = document.createElement('div');
        content.style.position = 'absolute';
        content.style.left = '-9999px';
        content.style.top = '0';
        content.style.width = '210mm'; // A4 width
        content.style.backgroundColor = 'white';
        content.style.color = 'black';
        content.style.fontFamily = 'Arial, sans-serif';

        content.innerHTML = `
            <div style="padding: 20px; color: black; background: white;">
                <h1 style="text-align: center; color: #4f46e5; margin-bottom: 10px;">VASANTHAM Records</h1>
                <p style="text-align: center; margin-bottom: 20px; color: #666;">Generated on: ${new Date().toLocaleString()}</p>
                <table style="width: 100%; border-collapse: collapse; font-size: 11px; color: black;">
                    <thead>
                        <tr style="background-color: #f3f4f6;">
                            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Serial No</th>
                            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Date</th>
                            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Name</th>
                            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Second Party</th>
                            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Location</th>
                            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Type</th>
                            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Value</th>
                            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Fees</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filteredEntries.map(entry => `
                            <tr>
                                <td style="border: 1px solid #ddd; padding: 8px;">${entry.serialNo}</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">${entry.date}</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">${entry.name}</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">${entry.secondParty || '-'}</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">${entry.location}</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">${entry.type}</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">₹${parseFloat(entry.value).toLocaleString('en-IN')}</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">₹${entry.fees}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <div style="margin-top: 20px; text-align: right; font-weight: bold; color: black;">
                    <p>Total Records: ${filteredEntries.length}</p>
                    <p>Total Value: ₹${filteredEntries.reduce((sum, e) => sum + (parseFloat(e.value) || 0), 0).toLocaleString('en-IN')}</p>
                </div>
            </div>
        `;

        // Append to body to ensure styles are computed correctly
        document.body.appendChild(content);

        // PDF Options
        const opt = {
            margin: 10,
            filename: 'vasantham_records.pdf',
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        // Generate PDF and then cleanup
        html2pdf().set(opt).from(content).save()
            .then(() => {
                document.body.removeChild(content);
                this.showToast('PDF Export successful!', 'success');
            })
            .catch(err => {
                console.error('PDF Export Error:', err);
                document.body.removeChild(content);
                this.showToast('Error exporting PDF', 'error');
            });
    }

    // ==========================================
    // WORKFLOW ALERT FEATURE
    // ==========================================

    setupWorkflowAlert() {
        this.workflowModal = document.getElementById('workflow-alert-modal');
        this.workflowBtn = document.getElementById('workflow-alert-btn');

        if (this.workflowBtn) {
            this.workflowBtn.addEventListener('click', () => {
                this.closeWorkflowModal();
            });
        }

        // Check every minute
        // We align it to the start of the minute for better precision if possible, 
        // but a simple interval every 30s is safe enough to catch the minute.
        setInterval(() => this.checkWorkflowTime(), 30000);

        // Initial check
        this.checkWorkflowTime();
    }

    checkWorkflowTime() {
        const now = new Date();
        const day = now.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
        const hours = now.getHours();
        const minutes = now.getMinutes();

        // Office Days: Mon (1) to Fri (5)
        const isOfficeDay = day >= 1 && day <= 5;

        // Time: 14:30
        const isTime = hours === 14 && minutes === 30;

        if (isOfficeDay && isTime) {
            // Check if already shown today
            const todayStr = now.toDateString();
            const lastShown = localStorage.getItem('workflowAlertLastShown');

            if (lastShown !== todayStr) {
                this.showWorkflowModal();
                localStorage.setItem('workflowAlertLastShown', todayStr);
            }
        }
    }

    showWorkflowModal() {
        if (!this.workflowModal) return;
        this.workflowModal.classList.remove('hidden-modal');
        requestAnimationFrame(() => {
            this.workflowModal.classList.add('show');
        });
    }

    closeWorkflowModal() {
        if (!this.workflowModal) return;
        this.workflowModal.classList.remove('show');
        setTimeout(() => {
            this.workflowModal.classList.add('hidden-modal');
        }, 300);
    }
}

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    new App();
});
