// scripts.js

document.addEventListener('DOMContentLoaded', function() {
    const subtotalInput = document.getElementById('C1');
    const resetButton = document.getElementById('C2');
    const taxSelect = document.getElementById('C3');

    // Reset button functionality
    resetButton.addEventListener('click', function() {
        subtotalInput.value = '';
        taxSelect.selectedIndex = 0;
        updateResults();
    });

    // Input validation for subtotal
    subtotalInput.addEventListener('input', function(event) {
        const value = event.target.value.replace(/[^0-9.]/g, '');
        if (value === '') {
            document.getElementById('R1').textContent = 'Enter a number of zero or more';
        } else {
            document.getElementById('R1').textContent = parseFloat(value).toFixed(2);
        }
    });

    // Input validation for tax amount
    taxSelect.addEventListener('change', function(event) {
        const value = event.target.value;
        if (value === '') {
            document.getElementById('R2').textContent = 'Enter a number of zero or more';
        } else {
            document.getElementById('R2').textContent = parseFloat(value).toFixed(2);
        }
    });

    // Calculate button functionality
    const calculateButton = document.getElementById('C4');
    calculateButton.addEventListener('click', function() {
        updateResults();
    });
});

function updateResults() {
    const subtotal = parseFloat(document.getElementById('C1').value).toFixed(2);
    const taxAmount = parseFloat(taxSelect.options[document.getElementById('C3').selectedIndex].text).toFixed(2);
    const totalPerPerson = (subtotal + taxAmount) / 2;
    const tipPercentage = document.getElementById('C4').options[document.getElementById('C5').value - 1].text;
    const grandTotal = subtotal + taxAmount + totalPerPerson * tipPercentage;

    document.getElementById('R3').textContent = `Total per person: ${totalPerPerson.toFixed(2)}, Tip: ${(subtotal + taxAmount) / 2 * (tipPercentage / 100).toFixed(2)}, Grand Total: ${grandTotal.toFixed(2)}`;
}
