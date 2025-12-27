import requests
import json

# Test data for Check & Pay scenario
test_data = {
    "amount": 50000,
    "oldbalanceOrg": 10000,
    "newbalanceOrig": -40000,
    "oldbalanceDest": 0,
    "newbalanceDest": 50000,
    "transactionType": "PAYMENT",
    "hour": 14,
    "day": 15
}

print("🔍 Testing API Response (Terminal Output):")
print("=" * 50)

try:
    response = requests.post('http://localhost:5000/predict', json=test_data)
    result = response.json()

    if result['success']:
        print("✅ API Response:")
        print(json.dumps(result['results'], indent=2))
        print("\n" + "=" * 50)
        print("📊 Key Points from API:")
        print(f"- Ensemble Probability: {result['results']['ensemble']['probability']:.4f}")
        print(f"- Ensemble Prediction: {result['results']['ensemble']['prediction']}")
        print(f"- XGBoost Probability: {result['results']['paper1']['probability']:.4f}")
        print(f"- SVM Probability: {result['results']['paper2_svm']['probability']:.4f}")
        print(f"- LR Probability: {result['results']['paper2_lr']['probability']:.4f}")
        print(f"- DT Probability: {result['results']['paper2_dt']['probability']:.4f}")
    else:
        print("❌ API Error:", result.get('error'))

except Exception as e:
    print("❌ Connection Error:", str(e))
