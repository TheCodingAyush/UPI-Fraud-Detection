// Load UPI directory for suggestions
let upiDirectory = [];

// Use relative path to work when serving from the `frontend` folder or opening file directly
fetch('./upi_directory.json')
    .then(response => response.json())
    .then(data => {
        upiDirectory = data;
        console.log('UPI directory loaded successfully');
    })
    .catch(error => console.error('Error loading UPI directory:', error));

// Auto-fill current time and day
function updateDateTime() {
    const now = new Date();
    const hourEl = document.getElementById('hour');
    const dayEl = document.getElementById('day');
    if (hourEl) hourEl.value = now.getHours();
    if (dayEl) dayEl.value = now.getDate();
}
updateDateTime();

// Mode switching
function setMode(mode) {
    const body = document.body;
    const checkPastBtn = document.getElementById('checkPastBtn');
    const checkPayBtn = document.getElementById('checkPayBtn');
    const formTitle = document.getElementById('formTitle');
    const actionBtn = document.getElementById('actionBtn');

    if (mode === 'check-past') {
        body.className = 'check-past-mode';
        checkPastBtn.classList.add('active');
        checkPayBtn.classList.remove('active');
        formTitle.textContent = '📊 Transaction Details';
        actionBtn.textContent = '🔍 Detect Fraud';
        updatePreview();
    } else if (mode === 'check-pay') {
        body.className = 'check-pay-mode';
        checkPayBtn.classList.add('active');
        checkPastBtn.classList.remove('active');
        formTitle.textContent = '💳 Make Payment';
        actionBtn.textContent = '💳 Check & Pay';
        updatePayPreview();
    }
}

// Initialize default mode
setMode('check-past');

// Transaction history management
let transactionHistory = JSON.parse(localStorage.getItem('transactionHistory')) || [];

function addToTransactionHistory(transactionData, results) {
    const recipientInput = document.getElementById('recipientInput');
    const historyItem = {
        id: Date.now(),
        amount: transactionData.amount,
        type: transactionData.transactionType,
        recipient: recipientInput ? recipientInput.value : 'Unknown',
        time: new Date().toLocaleTimeString(),
        isFraud: results.ensemble.isFraud,
        confidence: results.ensemble.probability
    };

    transactionHistory.unshift(historyItem); // Add to beginning
    if (transactionHistory.length > 10) {
        transactionHistory = transactionHistory.slice(0, 10); // Keep only last 10
    }

    localStorage.setItem('transactionHistory', JSON.stringify(transactionHistory));
    updateTransactionHistoryDisplay();
}

function updateTransactionHistoryDisplay() {
    const historyDiv = document.getElementById('transactionHistory');
    if (!historyDiv) return;
    if (transactionHistory.length === 0) {
        historyDiv.innerHTML = '<p style="color: #999; text-align: center; padding: 20px;">No transactions yet</p>';
        return;
    }

    historyDiv.innerHTML = transactionHistory.map(item => `
        <div class="history-item ${item.isFraud ? 'fraud' : 'safe'}">
            <div class="history-amount">₹${item.amount.toLocaleString('en-IN')}</div>
            <div class="history-recipient">${item.type}${item.recipient ? ` to ${item.recipient}` : ''}</div>
            <div class="history-time">${item.time}</div>
        </div>
    `).join('');
}

// Initialize transaction history display
updateTransactionHistoryDisplay();

// Update preview when amount changes
const amountEl = document.getElementById('amount');
if (amountEl) amountEl.addEventListener('input', updatePreview);
const transactionTypeEl = document.getElementById('transactionType');
if (transactionTypeEl) transactionTypeEl.addEventListener('change', updatePreview);

function updatePreview() {
    const amountInput = document.getElementById('amount');
    const transactionType = document.getElementById('transactionType');
    const preview = document.getElementById('transactionPreview');
    const previewText = document.getElementById('previewText');
    if (!preview || !previewText || !amountInput || !transactionType) return;

    const amount = amountInput.value;
    const type = transactionType.value;

    if (amount && parseFloat(amount) > 0) {
        preview.style.display = 'block';
        previewText.textContent = `You are initiating a ${type} of ₹${parseFloat(amount).toLocaleString('en-IN')}`;
    } else {
        preview.style.display = 'none';
    }
}

// Quick test functions with randomization
function testNormalTransaction() {
    const amounts = [500, 1000, 1500, 2000, 2500];
    const amount = amounts[Math.floor(Math.random() * amounts.length)];
    const oldBalance = amount * 20 + Math.random() * amount * 10; // 20-30x the amount
    const newBalance = oldBalance - amount;

    fillFormData({
        amount: amount,
        oldbalanceOrg: Math.round(oldBalance),
        newbalanceOrig: Math.round(newBalance),
        oldbalanceDest: Math.round(Math.random() * 50000),
        newbalanceDest: Math.round(Math.random() * 50000 + amount),
        transactionType: 'PAYMENT'
    });
    setTimeout(detectFraud, 500);
}

function testSuspiciousActivity() {
    const amounts = [25000, 35000, 45000, 55000, 65000];
    const amount = amounts[Math.floor(Math.random() * amounts.length)];
    const oldBalance = amount * 2 + Math.random() * amount; // 2-3x the amount
    const newBalance = oldBalance - amount;

    fillFormData({
        amount: amount,
        oldbalanceOrg: Math.round(oldBalance),
        newbalanceOrig: Math.round(newBalance),
        oldbalanceDest: 0,
        newbalanceDest: amount,
        transactionType: 'TRANSFER'
    });
    setTimeout(detectFraud, 500);
}

function testHighRiskFraud() {
    const amounts = [150000, 200000, 250000, 300000, 350000];
    const amount = amounts[Math.floor(Math.random() * amounts.length)];
    const oldBalance = amount * 1.5 + Math.random() * amount * 0.5; // 1.5-2x the amount
    const newBalance = oldBalance - amount;

    fillFormData({
        amount: amount,
        oldbalanceOrg: Math.round(oldBalance),
        newbalanceOrig: Math.round(newBalance),
        oldbalanceDest: 0,
        newbalanceDest: 0,
        transactionType: 'CASH_OUT'
    });
    const hourEl = document.getElementById('hour');
    if (hourEl) hourEl.value = Math.floor(Math.random() * 6);
    setTimeout(detectFraud, 500);
}

function testRandomScenario() {
    const scenarios = [testNormalTransaction, testSuspiciousActivity, testHighRiskFraud];
    scenarios[Math.floor(Math.random() * scenarios.length)]();
}

function fillFormData(data) {
    const get = id => document.getElementById(id);
    if (get('amount')) get('amount').value = data.amount;
    if (get('oldbalanceOrg')) get('oldbalanceOrg').value = data.oldbalanceOrg;
    if (get('newbalanceOrig')) get('newbalanceOrig').value = data.newbalanceOrig;
    if (get('oldbalanceDest')) get('oldbalanceDest').value = data.oldbalanceDest;
    if (get('newbalanceDest')) get('newbalanceDest').value = data.newbalanceDest;
    if (get('transactionType')) get('transactionType').value = data.transactionType;
    updateDateTime();
    updatePreview();
}

async function detectFraud() {
    const data = {
        amount: parseFloat(document.getElementById('amount').value) || 0,
        oldbalanceOrg: parseFloat(document.getElementById('oldbalanceOrg').value) || 0,
        newbalanceOrig: parseFloat(document.getElementById('newbalanceOrig').value) || 0,
        oldbalanceDest: parseFloat(document.getElementById('oldbalanceDest').value) || 0,
        newbalanceDest: parseFloat(document.getElementById('newbalanceDest').value) || 0,
        transactionType: document.getElementById('transactionType').value,
        hour: parseInt(document.getElementById('hour').value) || 0,
        day: parseInt(document.getElementById('day').value) || 1
    };

    const placeholder = document.getElementById('placeholderState');
    const loading = document.getElementById('loadingState');
    const resultsState = document.getElementById('resultsState');
    if (placeholder) placeholder.style.display = 'none';
    if (loading) loading.style.display = 'block';
    if (resultsState) resultsState.classList.remove('show');

    try {
        const response = await fetch('http://localhost:5000/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();
        if (result.success) {
            const formattedResults = formatAPIResponse(result.results, data);
            displayResults(formattedResults, data);
        } else {
            console.error('API Error:', result.error);
            alert('Failed to get prediction: ' + result.error);
            if (loading) loading.style.display = 'none';
            if (placeholder) placeholder.style.display = 'block';
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Failed to connect to API');
        if (loading) loading.style.display = 'none';
        if (placeholder) placeholder.style.display = 'block';
    }
}

function formatAPIResponse(apiResults, transactionData, isRecipientFraudulent = false, isHighAmount = false, isUnusualTime = false) {
    const reasons = [];
    if (isRecipientFraudulent) reasons.push('Recipient is marked as fraudulent in the UPI directory');
    if (isHighAmount) reasons.push('High transaction amount (above ₹50,000)');
    if (isUnusualTime) reasons.push('Transaction initiated during unusual hours (' + transactionData.hour + ':00)');
    if (transactionData.amount > 200000) reasons.push('Very high transaction amount (₹' + transactionData.amount.toLocaleString('en-IN') + ')');
    if (transactionData.transactionType === 'CASH_OUT') reasons.push('Transaction type: CASH_OUT (higher risk)');
    if (transactionData.hour < 6 || transactionData.hour > 22) reasons.push('Unusual transaction time (' + transactionData.hour + ':00 hours)');
    if (transactionData.oldbalanceDest === 0 && transactionData.newbalanceDest === 0) reasons.push('Destination account remains empty (suspicious pattern)');
    if (apiResults.paper1.probability > 0.5) reasons.push('XGBoost model detects high fraud probability');
    if (apiResults.ensemble.probability > 0.3) reasons.push('Ensemble model indicates elevated risk');

    const errorBalanceOrig = Math.abs(transactionData.newbalanceOrig + transactionData.amount - transactionData.oldbalanceOrg);
    const errorBalanceDest = Math.abs(transactionData.oldbalanceDest + transactionData.amount - transactionData.newbalanceDest);
    if (errorBalanceOrig > 1 || errorBalanceDest > 1) reasons.push('Balance calculation inconsistencies detected');

    return {
        paper1: {
            probability: apiResults.paper1.probability,
            accuracy: apiResults.paper1.accuracy
        },
        svm: {
            probability: apiResults.paper2_svm.probability,
            accuracy: apiResults.paper2_svm.accuracy
        },
        lr: {
            probability: apiResults.paper2_lr.probability,
            accuracy: apiResults.paper2_lr.accuracy
        },
        dt: {
            probability: apiResults.paper2_dt.probability,
            accuracy: apiResults.paper2_dt.accuracy
        },
        ensemble: {
            probability: apiResults.ensemble.probability,
            isFraud: apiResults.ensemble.prediction === 1,
            recommendation: apiResults.ensemble.recommendation
        },
        reasons: reasons.length > 0 ? reasons : ['Transaction appears normal']
    };
}

function displayResults(results, transactionData) {
    const resultsDiv = document.getElementById('resultsState');
    if (!resultsDiv) return;
    const isFraud = results.ensemble.isFraud;
    const confidence = results.ensemble.probability;

    let recommendation = results.ensemble.recommendation || 'Analysis in progress...';
    if (confidence < 0.3) recommendation = '✅ ' + recommendation;
    else if (confidence < 0.5) recommendation = '⚠️ ' + recommendation;
    else if (confidence < 0.7) recommendation = '🚨 ' + recommendation;
    else recommendation = '🛑 ' + recommendation;

    resultsDiv.innerHTML = `
        <div class="result-card ${isFraud ? 'fraud' : 'safe'}">
            <div class="result-header">
                <div class="icon">
                    ${isFraud ? '🚨' : '✅'}
                </div>
                <div>
                    <h3>${isFraud ? 'FRAUD DETECTED' : 'LEGITIMATE TRANSACTION'}</h3>
                    <p style="color: #666; margin-top: 5px;">Combined Ensemble Verdict</p>
                </div>
            </div>

            <div class="confidence-score">
                <div class="score">${(confidence * 100).toFixed(1)}%</div>
                <div class="label">Confidence Level</div>
            </div>

            <div class="risk-gauge">
                <div class="gauge-background">
                    <div class="gauge-pointer" style="left: ${confidence * 100}%"></div>
                </div>
                <div class="gauge-labels">
                    <span>Safe</span>
                    <span>Low Risk</span>
                    <span>Medium</span>
                    <span>High</span>
                    <span>Critical</span>
                </div>
            </div>

            <div style="background: white; padding: 15px; border-radius: 8px; margin-top: 15px;">
                <p style="color: #333; font-weight: 600; font-size: 1.1em;">${recommendation}</p>
            </div>

            ${results.reasons.length > 0 ? `
            <div class="fraud-reasons">
                <h4>🔍 Key Analysis Points:</h4>
                ${results.reasons.map(reason => `<div class="reason-item">${reason}</div>`).join('')}
            </div>
            ` : ''}
        </div>

        <div class="result-card">
            <h3 style="color: #667eea; margin-bottom: 15px;">🧠 Model Analysis</h3>
            <div class="model-name">
                <span>Combined Ensemble (Paper 1 + Paper 2)</span>
                <span style="color: #4caf50; font-size: 0.95em;">Highest model accuracy: ${(results.paper1.accuracy * 100).toFixed(1)}%</span>
            </div>
            <p style="color:#64748b; margin-bottom:12px;">Algorithms: Paper 1 — XGBoost + SMOTE + PCA; Paper 2 — SVM, Logistic Regression, Decision Tree</p>
            <div class="probability-bar">
                <div class="probability-fill ${getProbabilityClass(results.ensemble.probability)}" 
                     style="width: ${results.ensemble.probability * 100}%">
                    ${(results.ensemble.probability * 100).toFixed(1)}% Combined Fraud Probability
                </div>
            </div>
        </div>
    `;

    const loading = document.getElementById('loadingState');
    if (loading) loading.style.display = 'none';
    resultsDiv.classList.add('show');

    // Add transaction to history
    addToTransactionHistory(transactionData, results);
}

function getProbabilityClass(prob) {
    if (prob < 0.4) return 'low';
    if (prob < 0.7) return 'medium';
    return 'high';
}

// Handle action based on current mode
function handleAction() {
    const currentMode = document.body.className;
    if (currentMode === 'check-pay-mode') {
        handlePayAction();
    } else {
        detectFraud();
    }
}

// Handle Check & Pay mode action
async function handlePayAction() {
    const recipientInputEl = document.getElementById('recipientInput');
    const recipientInput = recipientInputEl ? recipientInputEl.value : '';
    const payAmount = parseFloat(document.getElementById('payAmount').value) || 0;

    if (!recipientInput || payAmount <= 0) {
        alert('Please enter recipient and amount');
        return;
    }

    const recipientData = upiDirectory.upi_ids ? upiDirectory.upi_ids.find(item =>
        item.id.toLowerCase() === recipientInput.toLowerCase() ||
        item.name.toLowerCase() === recipientInput.toLowerCase()
    ) : null;

    const isRecipientFraudulent = recipientData && recipientData.is_fraud;
    const currentHour = new Date().getHours();
    const isHighAmount = payAmount > 50000;
    const isUnusualTime = currentHour < 6 || currentHour > 22;

    const data = {
        amount: payAmount,
        oldbalanceOrg: 10000,
        newbalanceOrig: 10000 - payAmount,
        oldbalanceDest: 0,
        newbalanceDest: payAmount,
        transactionType: 'PAYMENT',
        hour: currentHour,
        day: new Date().getDate()
    };

    const placeholder = document.getElementById('placeholderState');
    const loading = document.getElementById('loadingState');
    const resultsState = document.getElementById('resultsState');
    if (placeholder) placeholder.style.display = 'none';
    if (loading) loading.style.display = 'block';
    if (resultsState) resultsState.classList.remove('show');

    try {
        const response = await fetch('http://localhost:5000/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();
        if (result.success) {
            if (isRecipientFraudulent || isHighAmount || isUnusualTime) {
                result.results.ensemble.prediction = 1;
                result.results.ensemble.probability = Math.max(result.results.ensemble.probability, 0.8);
                let reason = '';
                if (isRecipientFraudulent) reason += 'Recipient marked as fraudulent';
                if (isHighAmount) reason += (reason ? ', ' : '') + 'High amount';
                if (isUnusualTime) reason += (reason ? ', ' : '') + 'Unusual time';
                result.results.ensemble.recommendation = 'High Risk - ' + reason;
            }

            const formattedResults = formatAPIResponse(result.results, data, isRecipientFraudulent, isHighAmount, isUnusualTime);
            displayPayResults(formattedResults, data, recipientInput);
        } else {
            console.error('API Error:', result.error);
            alert('Failed to get prediction: ' + result.error);
            if (loading) loading.style.display = 'none';
            if (placeholder) placeholder.style.display = 'block';
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Failed to connect to API');
        if (loading) loading.style.display = 'none';
        if (placeholder) placeholder.style.display = 'block';
    }
}

// Display results for Check & Pay mode
function displayPayResults(results, transactionData, recipient) {
    const resultsDiv = document.getElementById('resultsState');
    if (!resultsDiv) return;
    const isFraud = results.ensemble.isFraud;
    const confidence = results.ensemble.probability;

    let recommendation = results.ensemble.recommendation || 'Analysis in progress...';
    if (confidence < 0.3) recommendation = '✅ ' + recommendation;
    else if (confidence < 0.5) recommendation = '⚠️ ' + recommendation;
    else if (confidence < 0.7) recommendation = '🚨 ' + recommendation;
    else recommendation = '🛑 ' + recommendation;

    const canProceed = confidence < 0.5; // Allow payment if risk is low to medium

    resultsDiv.innerHTML = `
        <div class="result-card ${isFraud ? 'fraud' : 'safe'}">
            <div class="result-header">
                <div class="icon">
                    ${isFraud ? '🚨' : '✅'}
                </div>
                <div>
                    <h3>${isFraud ? 'HIGH RISK DETECTED' : 'TRANSACTION APPROVED'}</h3>
                    <p style="color: #666; margin-top: 5px;">Payment to ${recipient}</p>
                </div>
            </div>

            <div class="confidence-score">
                <div class="score">${(confidence * 100).toFixed(1)}%</div>
                <div class="label">Fraud Risk Level</div>
            </div>

            <div class="risk-gauge">
                <div class="gauge-background">
                    <div class="gauge-pointer" style="left: ${confidence * 100}%"></div>
                </div>
                <div class="gauge-labels">
                    <span>Safe</span>
                    <span>Low Risk</span>
                    <span>Medium</span>
                    <span>High</span>
                    <span>Critical</span>
                </div>
            </div>

            <div style="background: white; padding: 15px; border-radius: 8px; margin-top: 15px;">
                <p style="color: #333; font-weight: 600; font-size: 1.1em;">${recommendation}</p>
            </div>

            ${canProceed ? `
                <button class="btn" style="margin-top: 15px; background: linear-gradient(135deg, #4caf50, #45a049);" onclick="proceedWithPayment('${recipient}', ${transactionData.amount})">
                    💳 Proceed with Payment
                </button>
            ` : `
                <div style="background: #ffebee; padding: 15px; border-radius: 8px; margin-top: 15px; border-left: 4px solid #f44336;">
                    <p style="color: #c62828; font-weight: 600;">⚠️ Payment Blocked Due to High Risk</p>
                    <p style="color: #666; margin-top: 5px;">Please contact your bank or try a different payment method.</p>
                </div>
            `}

            ${results.reasons.length > 0 ? `
            <div class="fraud-reasons">
                <h4>🔍 Analysis Details:</h4>
                ${results.reasons.map(reason => `<div class="reason-item">${reason}</div>`).join('')}
            </div>
            ` : ''}
        </div>

        <div class="result-card">
            <h3 style="color: #667eea; margin-bottom: 15px;">🧠 Model Analysis</h3>
            <div class="model-name">
                <span>Combined Ensemble (Paper 1 + Paper 2)</span>
                <span style="color: #4caf50;">${(results.ensemble.probability * 100).toFixed(1)}% Risk</span>
            </div>
            <p style="color:#64748b; margin-bottom:12px;">Algorithms: Paper 1 — XGBoost + SMOTE + PCA; Paper 2 — SVM, Logistic Regression, Decision Tree</p>
            <div class="probability-bar">
                <div class="probability-fill ${getProbabilityClass(results.ensemble.probability)}" 
                     style="width: ${results.ensemble.probability * 100}%">
                    ${(results.ensemble.probability * 100).toFixed(1)}% Fraud Probability
                </div>
            </div>
        </div>
    `;

    const loading = document.getElementById('loadingState');
    if (loading) loading.style.display = 'none';
    resultsDiv.classList.add('show');

    // Add transaction to history
    addToTransactionHistory(transactionData, results);
}

// Proceed with payment (mock function)
function proceedWithPayment(recipient, amount) {
    alert(`✅ Payment of ₹${amount.toLocaleString('en-IN')} to ${recipient} has been processed successfully!`);
    const recipientEl = document.getElementById('recipientInput');
    const payAmountEl = document.getElementById('payAmount');
    const payPurposeEl = document.getElementById('payPurpose');
    if (recipientEl) recipientEl.value = '';
    if (payAmountEl) payAmountEl.value = '';
    if (payPurposeEl) payPurposeEl.value = '';
    const resultsDiv = document.getElementById('resultsState');
    if (resultsDiv) resultsDiv.classList.remove('show');
    const placeholder = document.getElementById('placeholderState');
    if (placeholder) placeholder.style.display = 'block';
}

// Update preview for Check & Pay mode
function updatePayPreview() {
    const amount = document.getElementById('payAmount') ? document.getElementById('payAmount').value : '';
    const recipient = document.getElementById('recipientInput') ? document.getElementById('recipientInput').value : '';
    const preview = document.getElementById('transactionPreview');
    const previewText = document.getElementById('previewText');
    if (!preview || !previewText) return;

    if (amount && parseFloat(amount) > 0 && recipient) {
        preview.style.display = 'block';
        previewText.textContent = `Payment of ₹${parseFloat(amount).toLocaleString('en-IN')} to ${recipient}`;
    } else {
        preview.style.display = 'none';
    }
}

// Add event listeners for Check & Pay mode
const payAmountEl = document.getElementById('payAmount');
if (payAmountEl) payAmountEl.addEventListener('input', updatePayPreview);
const recipientInputEl = document.getElementById('recipientInput');
if (recipientInputEl) recipientInputEl.addEventListener('input', updatePayPreview);

// Delete all transactions function
function deleteAllTransactions() {
    if (confirm('Are you sure you want to delete all transaction history? This action cannot be undone.')) {
        transactionHistory = [];
        localStorage.setItem('transactionHistory', JSON.stringify(transactionHistory));
        updateTransactionHistoryDisplay();
    }
}

// Expose some functions to global scope used by inline handlers
window.setMode = setMode;
window.handleAction = handleAction;
window.testNormalTransaction = testNormalTransaction;
window.testSuspiciousActivity = testSuspiciousActivity;
window.testHighRiskFraud = testHighRiskFraud;
window.testRandomScenario = testRandomScenario;
window.deleteAllTransactions = deleteAllTransactions;
window.proceedWithPayment = proceedWithPayment;
