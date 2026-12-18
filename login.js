
const form = document.getElementById("auth-form");
const toggleForm = document.getElementById("toggle-form");

const nameInput = document.getElementById("name");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const title = document.getElementById("form-title");
const submitBtn = document.getElementById("submit-btn");
const message = document.getElementById("message");

let isSignup = false;

// Switch between login and signup
toggleForm.addEventListener("click", function(e) {
    e.preventDefault();

    isSignup = !isSignup;

    title.textContent = isSignup ? "Create Account" : "Welcome Back!";
    submitBtn.textContent = isSignup ? "Sign Up" : "Login";

    nameInput.hidden = !isSignup;
    nameInput.required = isSignup;

    toggleForm.textContent = isSignup ? "Login" : "Sign up";

    document.querySelector(".switch-text").childNodes[0].textContent =
        isSignup ? "Already have an account? " : "Don't have an account? ";

    message.textContent = "";
});

// Handle form submission
form.addEventListener("submit", function(e) {
    e.preventDefault();

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    const users = JSON.parse(localStorage.getItem("users")) || [];

    if (isSignup) {

        const name = nameInput.value.trim();

        if (password.length < 6) {
            message.textContent = "Password must contain at least 6 characters.";
            return;
        }

        const existingUser = users.find(user => user.email === email);

        if (existingUser) {
            message.textContent = "Account already exists. Please login.";
            return;
        }

        users.push({ name, email, password });

        localStorage.setItem("users", JSON.stringify(users));

        message.textContent = "Account created! Please login.";
        message.style.color = "green";

        isSignup = false;
        title.textContent = "Welcome Back!";
        submitBtn.textContent = "Login";
        nameInput.hidden = true;
        nameInput.required = false;
        toggleForm.textContent = "Sign up";

    } else {

        const user = users.find(
            user => user.email === email && user.password === password
        );

        if (!user) {
            message.textContent = "Invalid email or password.";
            message.style.color = "red";
            return;
        }

        localStorage.setItem("loggedInUser", JSON.stringify({
            name: user.name,
            email: user.email
        }));

        window.location.href = "index.html";
    }
});
