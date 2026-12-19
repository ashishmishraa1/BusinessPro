
document.addEventListener("DOMContentLoaded", function () {

    // =================================
    // 1. MOBILE MENU
    // =================================

    const menuToggle = document.querySelector(
        "#menu-toggle, .menu-toggle, .hamburger"
    );

    const navMenu = document.querySelector(
        "#nav-menu, .nav-menu, .navbar ul"
    );

    if (menuToggle && navMenu) {
        menuToggle.addEventListener("click", function () {
            navMenu.classList.toggle("active");
            menuToggle.classList.toggle("active");

            const expanded =
                menuToggle.getAttribute("aria-expanded") === "true";

            menuToggle.setAttribute("aria-expanded", String(!expanded));
        });
    }

    // Close mobile menu after clicking a navigation link
    document.querySelectorAll("nav a").forEach(function (link) {
        link.addEventListener("click", function () {
            if (navMenu) {
                navMenu.classList.remove("active");
            }

            if (menuToggle) {
                menuToggle.classList.remove("active");
                menuToggle.setAttribute("aria-expanded", "false");
            }
        });
    });


    // =================================
    // 2. CONTACT FORM
    // =================================

    const contactForm = document.querySelector(
        "#contactForm, #contact-form, form[data-contact-form]"
    );

    if (contactForm) {

        contactForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const nameInput = contactForm.querySelector(
                '[name="name"]'
            );

            const phoneInput = contactForm.querySelector(
                '[name="phone"]'
            );

            const emailInput = contactForm.querySelector(
                '[name="email"]'
            );

            const messageInput = contactForm.querySelector(
                '[name="message"]'
            );

            if (!nameInput || !phoneInput || !messageInput) {
                alert("Contact form fields are missing.");
                return;
            }

            const name = nameInput.value.trim();
            const phone = phoneInput.value.trim();

            const email = emailInput
                ? emailInput.value.trim()
                : "";

            const message = messageInput.value.trim();

            // Validation
            if (name.length < 2 || name.length > 100) {
                alert("Please enter a valid name.");
                nameInput.focus();
                return;
            }

            if (!/^[0-9+\-\s()]{10,20}$/.test(phone)) {
                alert("Please enter a valid phone number.");
                phoneInput.focus();
                return;
            }

            if (
                email &&
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            ) {
                alert("Please enter a valid email address.");
                if (emailInput) emailInput.focus();
                return;
            }

            if (!message || message.length > 5000) {
                alert("Please enter a message under 5000 characters.");
                messageInput.focus();
                return;
            }

            // Submit button
            const submitButton = contactForm.querySelector(
                'button[type="submit"], input[type="submit"]'
            );

            const originalText = submitButton
                ? submitButton.textContent
                : "";

            if (submitButton) {
                submitButton.disabled = true;

                if (submitButton.tagName === "INPUT") {
                    submitButton.value = "Sending...";
                } else {
                    submitButton.textContent = "Sending...";
                }
            }

            try {

                const response = await fetch("/contact", {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        name: name,
                        phone: phone,
                        email: email,
                        message: message
                    })
                });

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || "Unable to send message."
                    );
                }

                showNotification(
                    result.message ||
                    "Your message has been submitted successfully!",
                    "success"
                );

                contactForm.reset();

            } catch (error) {

                console.error("Contact form error:", error);

                showNotification(
                    error.message || "Something went wrong. Please try again.",
                    "error"
                );

            } finally {

                if (submitButton) {
                    submitButton.disabled = false;

                    if (submitButton.tagName === "INPUT") {
                        submitButton.value = originalText;
                    } else {
                        submitButton.textContent =
                            originalText || "Send Message";
                    }
                }
            }
        });
    }


    // =================================
    // 3. NOTIFICATION FUNCTION
    // =================================

    function showNotification(message, type) {

        let notification = document.getElementById(
            "businesspro-notification"
        );

        if (!notification) {

            notification = document.createElement("div");

            notification.id = "businesspro-notification";

            notification.style.position = "fixed";
            notification.style.top = "20px";
            notification.style.right = "20px";
            notification.style.zIndex = "99999";
            notification.style.padding = "15px 22px";
            notification.style.borderRadius = "8px";
            notification.style.color = "#ffffff";
            notification.style.fontSize = "14px";
            notification.style.maxWidth = "350px";
            notification.style.boxShadow =
                "0 4px 15px rgba(0,0,0,0.2)";

            document.body.appendChild(notification);
        }

        notification.style.backgroundColor =
            type === "success" ? "#198754" : "#dc3545";

        notification.textContent = message;
        notification.style.display = "block";

        clearTimeout(notification.hideTimer);

        notification.hideTimer = setTimeout(function () {
            notification.style.display = "none";
        }, 4000);
    }


    // =================================
    // 4. WHATSAPP BUTTON
    // =================================

    document.querySelectorAll(
        ".whatsapp-btn, #whatsapp-btn, [data-whatsapp]"
    ).forEach(function (button) {

        button.addEventListener("click", function (event) {

            const number = button.dataset.phone ||
                button.dataset.whatsapp;

            if (!number) {
                return;
            }

            const cleanNumber = number.replace(/\D/g, "");

            if (!cleanNumber) {
                return;
            }

            event.preventDefault();

            const whatsappURL =
                "https://wa.me/" + cleanNumber;

            window.open(
                whatsappURL,
                "_blank",
                "noopener,noreferrer"
            );
        });
    });


    // =================================
    // 5. CURRENT YEAR
    // =================================

    const yearElement = document.getElementById(
        "current-year"
    );

    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }


    // =================================
    // 6. SMOOTH SCROLL
    // =================================

    document.querySelectorAll('a[href^="#"]').forEach(
        function (link) {

            link.addEventListener("click", function (event) {

                const targetID = link.getAttribute("href");

                if (!targetID || targetID === "#") {
                    return;
                }

                const target = document.querySelector(targetID);

                if (target) {
                    event.preventDefault();

                    target.scrollIntoView({
                        behavior: "smooth",
                        block: "start"
                    });
                }
            });
        }
    );


    console.log("BusinessPro JavaScript loaded successfully!");

});
