// s2-module.js

document.addEventListener('DOMContentLoaded', function() {
    const tipPercentageSelect = document.getElementById('C4');
    const numberOfPeopleInput = document.getElementById('C5');

    // Input validation for tip percentage
    tipPercentageSelect.addEventListener('input', function(event) {
        const value = event.target.value;
        if (value < 0 || isNaN(value)) {
            document.getElementById('C4').setCustomValidity('Enter a number of zero or more');
        } else {
            document.getElementById('C4').setCustomValidity('');
        }
    });

    // Input validation for number of people
    numberOfPeopleInput.addEventListener('input', function(event) {
        const value = event.target.value;
        if (value === '' || isNaN(value) || value < 1 || value > 20) {
            document.getElementById('C5').setCustomValidity('Enter a whole number from 1 to 20');
        } else {
            document.getElementById('C5').setCustomValidity('');
        }
    });
});
