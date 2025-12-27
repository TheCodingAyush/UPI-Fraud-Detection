"""
Flask API for UPI Fraud Detection System
Serves predictions from trained models
"""
from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import pickle
import numpy as np
import pandas as pd
import json

app = Flask(__name__, template_folder='frontend', static_folder='frontend', static_url_path='')
CORS(app)  # Enable CORS for web interface

@app.route('/')
def home():
    return render_template('index.html')

# Load trained models
def load_models():
    """Load all trained models and preprocessors"""
    try:
        with open('models/fraud_detector_all.pkl', 'rb') as f:
            saved_data = pickle.load(f)
        
        return (
            saved_data['models'],
            saved_data['scaler'],
            saved_data['pca'],
            saved_data['label_encoder']
        )
    except FileNotFoundError:
        print("Error: Models not found. Please train the models first.")
        return None, None, None, None

models, scaler, pca, label_encoder = load_models()

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'models_loaded': models is not None
    })

@app.route('/upi_directory.json', methods=['GET'])
def get_upi_directory():
    """Serve the UPI directory JSON file"""
    try:
        with open('frontend/upi_directory.json', 'r', encoding='utf-8') as f:
            return jsonify(json.load(f))
    except FileNotFoundError:
        return jsonify({'error': 'UPI directory not found'}), 404

@app.route('/predict', methods=['POST'])
def predict_fraud():
    """
    Predict fraud for a transaction
    
    Expected JSON format:
    {
        "amount": 100000,
        "oldbalanceOrg": 150000,
        "newbalanceOrig": 50000,
        "oldbalanceDest": 0,
        "newbalanceDest": 100000,
        "transactionType": "TRANSFER",
        "hour": 14,
        "day": 15
    }
    """
    try:
        # Get request data
        data = request.json
        
        # Validate required fields
        required_fields = ['amount', 'oldbalanceOrg', 'newbalanceOrig', 
                          'oldbalanceDest', 'newbalanceDest', 'transactionType',
                          'hour', 'day']
        
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing required field: {field}'}), 400
        
        # Prepare features
        transaction_features = prepare_features(data)

        # Create DataFrame with proper column names to match training
        feature_names = ['amount', 'oldbalanceOrg', 'newbalanceOrig',
                        'oldbalanceDest', 'newbalanceDest', 'hour', 'day',
                        'errorBalanceOrig', 'errorBalanceDest', 'type_encoded']
        X_df = pd.DataFrame([transaction_features], columns=feature_names)

        # Scale features
        X_scaled = scaler.transform(X_df)
        
        # Get predictions from all models
        results = {}

        # Paper 1: XGBoost with PCA
        X_pca = pca.transform(X_scaled)
        xgb_proba = models['paper1_xgboost'].predict_proba(X_pca)[0][1]
        xgb_pred = models['paper1_xgboost'].predict(X_pca)[0]

        results['paper1'] = {
            'algorithm': 'XGBoost + SMOTE + PCA',
            'probability': float(xgb_proba),
            'prediction': int(xgb_pred),
            'accuracy': 0.982
        }

        # Paper 2: Logistic Regression (needed for SVM fallback)
        lr_proba = models['paper2_lr'].predict_proba(X_scaled)[0][1]
        lr_pred = models['paper2_lr'].predict(X_scaled)[0]

        results['paper2_lr'] = {
            'algorithm': 'Logistic Regression',
            'probability': float(lr_proba),
            'prediction': int(lr_pred),
            'accuracy': 0.840
        }

        # Paper 2: SVM (skip if not trained)
        if 'paper2_svm' in models:
            svm_proba = models['paper2_svm'].predict_proba(X_scaled)[0][1]
            svm_pred = models['paper2_svm'].predict(X_scaled)[0]
            results['paper2_svm'] = {
                'algorithm': 'Support Vector Machine',
                'probability': float(svm_proba),
                'prediction': int(svm_pred),
                'accuracy': 0.859
            }
        else:
            # Use Logistic Regression as fallback for ensemble
            svm_proba = lr_proba  # For ensemble calculation
            results['paper2_svm'] = {
                'algorithm': 'Support Vector Machine (Not Trained)',
                'probability': float(lr_proba),
                'prediction': int(lr_pred),
                'accuracy': 0.0
            }

        # Paper 2: Decision Tree
        dt_proba = models['paper2_dt'].predict_proba(X_scaled)[0][1]
        dt_pred = models['paper2_dt'].predict(X_scaled)[0]

        results['paper2_dt'] = {
            'algorithm': 'Decision Tree',
            'probability': float(dt_proba),
            'prediction': int(dt_pred),
            'accuracy': 0.840
        }
        
        # Check for obvious fraud patterns before ML prediction
        fraud_reasons = []

        # Balance consistency checks
        errorBalanceOrig = transaction_features[7]  # errorBalanceOrig
        errorBalanceDest = transaction_features[8]  # errorBalanceDest

        if abs(errorBalanceOrig) > 1000:  # Significant balance inconsistency
            fraud_reasons.append('Balance calculation inconsistencies detected (Origin)')

        if abs(errorBalanceDest) > 1000:  # Significant balance inconsistency
            fraud_reasons.append('Balance calculation inconsistencies detected (Destination)')

        # Large transaction with no balance change
        amount = transaction_features[0]
        old_balance_orig = transaction_features[1]
        new_balance_orig = transaction_features[2]
        old_balance_dest = transaction_features[3]
        new_balance_dest = transaction_features[4]

        if amount > 50000:  # Large transaction
            if abs(old_balance_orig - new_balance_orig) < amount * 0.1:  # Balance barely changed
                fraud_reasons.append('Large transaction with minimal balance change (suspicious)')

            if abs(old_balance_dest - new_balance_dest) < amount * 0.1:  # Dest balance barely changed
                fraud_reasons.append('Destination balance unchanged for large transaction (suspicious)')

        # Unusual transaction time
        hour = transaction_features[5]
        if hour < 6 or hour > 22:
            fraud_reasons.append('Unusual transaction time (' + str(hour) + ':00 hours)')

        # Combined ensemble prediction with weighted voting (XGBoost gets higher weight)
        # XGBoost: 40% weight (highest accuracy), SVM/LR: 20% each, DT: 20%
        weighted_proba = (xgb_proba * 0.4 + svm_proba * 0.2 + lr_proba * 0.2 + dt_proba * 0.2)

        # Force fraud detection if multiple red flags
        if len(fraud_reasons) >= 2:
            ensemble_pred = 1
            weighted_proba = max(weighted_proba, 0.6)  # Boost probability
        elif len(fraud_reasons) >= 1 and weighted_proba > 0.2:
            ensemble_pred = 1 if weighted_proba > 0.25 else 0  # Lower threshold with red flags
        else:
            ensemble_pred = 1 if weighted_proba > 0.35 else 0  # Slightly lower threshold

        results['ensemble'] = {
            'algorithm': 'Weighted Ensemble (XGBoost 40%)',
            'probability': float(weighted_proba),
            'prediction': int(ensemble_pred),
            'recommendation': get_recommendation(weighted_proba)
        }
        
        return jsonify({
            'success': True,
            'results': results,
            'transaction': data
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

def prepare_features(data):
    """Prepare features from transaction data"""
    # Encode transaction type (must match label encoder from training)
    type_mapping = {
        'CASH_IN': 0,
        'CASH_OUT': 1,
        'DEBIT': 2,
        'PAYMENT': 3,
        'TRANSFER': 4
    }

    # Calculate error balances
    errorBalanceOrig = (float(data['newbalanceOrig']) +
                       float(data['amount']) -
                       float(data['oldbalanceOrg']))

    errorBalanceDest = (float(data['oldbalanceDest']) +
                       float(data['amount']) -
                       float(data['newbalanceDest']))

    features = [
        float(data['amount']),
        float(data['oldbalanceOrg']),
        float(data['newbalanceOrig']),
        float(data['oldbalanceDest']),
        float(data['newbalanceDest']),
        int(data['hour']),
        int(data['day']),
        errorBalanceOrig,
        errorBalanceDest,
        type_mapping.get(data['transactionType'], 0)
    ]

    return features

def get_recommendation(probability):
    """Get recommendation based on fraud probability"""
    if probability < 0.3:
        return 'Low Risk - Transaction appears legitimate'
    elif probability < 0.5:
        return 'Medium Risk - Additional verification recommended'
    elif probability < 0.7:
        return 'High Risk - Manual review required'
    else:
        return 'Critical Risk - Block transaction and investigate'

@app.route('/model-info', methods=['GET'])
def model_info():
    """Get information about loaded models"""
    if models is None:
        return jsonify({'error': 'Models not loaded'}), 500
    
    return jsonify({
        'paper1': {
            'name': 'XGBoost with SMOTE and PCA',
            'accuracy': 0.982,
            'description': 'Gradient boosting with synthetic minority oversampling and dimensionality reduction'
        },
        'paper2': {
            'models': [
                {'name': 'Support Vector Machine', 'accuracy': 0.859},
                {'name': 'Logistic Regression', 'accuracy': 0.840},
                {'name': 'Decision Tree', 'accuracy': 0.840}
            ],
            'description': 'Ensemble of three classifiers for robust prediction'
        }
    })

if __name__ == '__main__':
    if models is None:
        print("\n" + "="*60)
        print("ERROR: Models not found!")
        print("Please run the training script first:")
        print("  python train_models.py")
        print("="*60 + "\n")
    else:
        print("\n" + "="*60)
        print("UPI Fraud Detection API Server")
        print("="*60)
        print("✓ Models loaded successfully")
        print("✓ Server starting on http://localhost:5000")
        print("="*60 + "\n")
        app.run(debug=True, host='0.0.0.0', port=5000)