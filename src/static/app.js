document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  
  // UI Elements
  const userIconBtn = document.getElementById("user-icon-btn");
  const userMenuDropdown = document.getElementById("user-menu-dropdown");
  const loginBtn = document.getElementById("login-btn");
  const loginModal = document.getElementById("login-modal");
  const closeLoginModalBtn = document.getElementById("close-login-modal");
  const loginForm = document.getElementById("login-form");
  const loginMessage = document.getElementById("login-message");
  const logoutBtn = document.getElementById("logout-btn");
  const signupContainer = document.getElementById("signup-container");
  const studentView = document.getElementById("student-view");
  
  // Session storage
  let sessionToken = localStorage.getItem("sessionToken");
  let isTeacher = false;

  // Initialize authentication state
  function updateAuthUI() {
    if (sessionToken) {
      // Teacher is logged in
      isTeacher = true;
      document.getElementById("login-section").classList.add("hidden");
      document.getElementById("teacher-section").classList.remove("hidden");
      document.getElementById("teacher-name").textContent = `Logged in as teacher`;
      signupContainer.classList.remove("hidden");
      studentView.classList.add("hidden");
    } else {
      // Not logged in (student view)
      isTeacher = false;
      document.getElementById("login-section").classList.remove("hidden");
      document.getElementById("teacher-section").classList.add("hidden");
      signupContainer.classList.add("hidden");
      studentView.classList.remove("hidden");
    }
  }

  // User menu dropdown toggle
  userIconBtn.addEventListener("click", () => {
    userMenuDropdown.classList.toggle("hidden");
  });

  // Close dropdown when clicking outside
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".user-menu")) {
      userMenuDropdown.classList.add("hidden");
    }
  });

  // Login button
  loginBtn.addEventListener("click", () => {
    loginModal.classList.remove("hidden");
  });

  // Close login modal
  closeLoginModalBtn.addEventListener("click", () => {
    loginModal.classList.add("hidden");
  });

  // Login form submission
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    try {
      const response = await fetch("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });

      if (response.ok) {
        const data = await response.json();
        sessionToken = data.session_token;
        localStorage.setItem("sessionToken", sessionToken);
        loginMessage.textContent = data.message;
        loginMessage.className = "message success";
        loginMessage.classList.remove("hidden");
        
        setTimeout(() => {
          loginModal.classList.add("hidden");
          loginForm.reset();
          loginMessage.classList.add("hidden");
          updateAuthUI();
          fetchActivities();
        }, 1500);
      } else {
        const error = await response.json();
        loginMessage.textContent = error.detail || "Login failed";
        loginMessage.className = "message error";
        loginMessage.classList.remove("hidden");
      }
    } catch (error) {
      loginMessage.textContent = "Login error. Please try again.";
      loginMessage.className = "message error";
      loginMessage.classList.remove("hidden");
      console.error("Login error:", error);
    }
  });

  // Logout button
  logoutBtn.addEventListener("click", async () => {
    if (sessionToken) {
      try {
        await fetch(`/logout?session_token=${encodeURIComponent(sessionToken)}`, {
          method: "POST"
        });
      } catch (error) {
        console.error("Logout error:", error);
      }
    }
    sessionToken = null;
    localStorage.removeItem("sessionToken");
    userMenuDropdown.classList.add("hidden");
    updateAuthUI();
    fetchActivities();
  });

  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      // Clear loading message
      activitiesList.innerHTML = "";
      activitySelect.innerHTML = '<option value="">-- Select an activity --</option>';

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft =
          details.max_participants - details.participants.length;

        // Create participants HTML - only show delete buttons to teachers
        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
              <h5>Participants (${details.participants.length}/${details.max_participants}):</h5>
              <ul class="participants-list">
                ${details.participants
                  .map(
                    (email) =>
                      `<li><span class="participant-email">${email}</span>${isTeacher ? `<button class="delete-btn" data-activity="${name}" data-email="${email}">❌</button>` : ""}</li>`
                  )
                  .join("")}
              </ul>
            </div>`
            : `<p><em>No participants yet</em></p>`;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">
            ${participantsHTML}
          </div>
        `;

        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      // Add event listeners to delete buttons (only for teachers)
      if (isTeacher) {
        document.querySelectorAll(".delete-btn").forEach((button) => {
          button.addEventListener("click", handleUnregister);
        });
      }
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  // Handle unregister functionality (teacher only)
  async function handleUnregister(event) {
    event.preventDefault();
    
    if (!isTeacher || !sessionToken) {
      messageDiv.textContent = "Only teachers can unregister students";
      messageDiv.className = "message error";
      messageDiv.classList.remove("hidden");
      return;
    }

    const button = event.target;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/unregister?email=${encodeURIComponent(email)}&session_token=${encodeURIComponent(sessionToken)}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "message success";

        // Refresh activities list to show updated participants
        fetchActivities();
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "message error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to unregister. Please try again.";
      messageDiv.className = "message error";
      messageDiv.classList.remove("hidden");
      console.error("Error unregistering:", error);
    }
  }

  // Handle form submission (teacher only)
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!isTeacher || !sessionToken) {
      messageDiv.textContent = "Only teachers can register students";
      messageDiv.className = "message error";
      messageDiv.classList.remove("hidden");
      return;
    }

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/signup?email=${encodeURIComponent(email)}&session_token=${encodeURIComponent(sessionToken)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "message success";
        signupForm.reset();

        // Refresh activities list to show updated participants
        fetchActivities();
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "message error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to sign up. Please try again.";
      messageDiv.className = "message error";
      messageDiv.classList.remove("hidden");
      console.error("Error signing up:", error);
    }
  });

  // Initialize app
  updateAuthUI();
  fetchActivities();
});
