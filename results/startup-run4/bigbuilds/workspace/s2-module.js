// s2-module.js

document.addEventListener('DOMContentLoaded', function() {
    const tipPercentageInput = document.getElementById('C4');
    const numberOfPeopleInput = document.getElementById('C5');
    const resultsDiv = document.getElementById('results');

    // Initialize tip percentage buttons
    const tipOptions = [10, 15, 18, 20];
    tipOptions.forEach(option => {
        const button = document.createElement('button');
        button.textContent = `${option}%`;
        button.value = option;
        button.addEventListener('click', function() {
            tipPercentageInput.value = option;
            validateTipPercentage();
        });
        resultsDiv.appendChild(button);
    });

    // Input validation for tip percentage
    tipPercentageInput.addEventListener('input', function() {
        validateTipPercentage();
    });

    // Input validation for number of people
    numberOfPeopleInput.addEventListener('input', function() {
        validateNumberOfPeople();
    });

    // Validate tip percentage
    function validateTipPercentage() {
        const value = tipPercentageInput.value;
        if (isNaN(value) || value < 0) {
            document.getElementById('R4').textContent = 'Enter a number of zero or more';
        } else {
            document.getElementById('R4').textContent = '';
        }
    }

    // Validate number of people
    function validateNumberOfPeople() {
        const value = numberOfPeopleInput.value;
        if (isNaN(value) || value < 1 || value > 20) {
            document.getElementById('R5').textContent = 'Enter a whole number from 1 to 20';
        } else {
            document.getElementById('R5').textContent = '';
        }
    }
});
