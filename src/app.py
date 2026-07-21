"""
High School Management System API

A super simple FastAPI application that allows students to view and sign up
for extracurricular activities at Mergington High School.
"""

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
import json
import os
from pathlib import Path
from datetime import datetime, timedelta

app = FastAPI(title="Mergington High School API",
              description="API for viewing and signing up for extracurricular activities")

# Simple session storage (in-memory)
active_sessions = {}

# Mount the static files directory
current_dir = Path(__file__).parent
app.mount("/static", StaticFiles(directory=os.path.join(Path(__file__).parent,
          "static")), name="static")

# Load teacher credentials
def load_teachers():
    """Load teacher credentials from JSON file"""
    teachers_file = os.path.join(Path(__file__).parent, "teachers.json")
    with open(teachers_file, "r") as f:
        data = json.load(f)
    return {teacher["username"]: teacher["password"] for teacher in data["teachers"]}

teachers = load_teachers()

# Request/Response models
class LoginRequest(BaseModel):
    username: str
    password: str

class LoginResponse(BaseModel):
    session_token: str
    message: str

# In-memory activity database
activities = {
    "Chess Club": {
        "description": "Learn strategies and compete in chess tournaments",
        "schedule": "Fridays, 3:30 PM - 5:00 PM",
        "max_participants": 12,
        "participants": ["michael@mergington.edu", "daniel@mergington.edu"]
    },
    "Programming Class": {
        "description": "Learn programming fundamentals and build software projects",
        "schedule": "Tuesdays and Thursdays, 3:30 PM - 4:30 PM",
        "max_participants": 20,
        "participants": ["emma@mergington.edu", "sophia@mergington.edu"]
    },
    "Gym Class": {
        "description": "Physical education and sports activities",
        "schedule": "Mondays, Wednesdays, Fridays, 2:00 PM - 3:00 PM",
        "max_participants": 30,
        "participants": ["john@mergington.edu", "olivia@mergington.edu"]
    },
    "Soccer Team": {
        "description": "Join the school soccer team and compete in matches",
        "schedule": "Tuesdays and Thursdays, 4:00 PM - 5:30 PM",
        "max_participants": 22,
        "participants": ["liam@mergington.edu", "noah@mergington.edu"]
    },
    "Basketball Team": {
        "description": "Practice and play basketball with the school team",
        "schedule": "Wednesdays and Fridays, 3:30 PM - 5:00 PM",
        "max_participants": 15,
        "participants": ["ava@mergington.edu", "mia@mergington.edu"]
    },
    "Art Club": {
        "description": "Explore your creativity through painting and drawing",
        "schedule": "Thursdays, 3:30 PM - 5:00 PM",
        "max_participants": 15,
        "participants": ["amelia@mergington.edu", "harper@mergington.edu"]
    },
    "Drama Club": {
        "description": "Act, direct, and produce plays and performances",
        "schedule": "Mondays and Wednesdays, 4:00 PM - 5:30 PM",
        "max_participants": 20,
        "participants": ["ella@mergington.edu", "scarlett@mergington.edu"]
    },
    "Math Club": {
        "description": "Solve challenging problems and participate in math competitions",
        "schedule": "Tuesdays, 3:30 PM - 4:30 PM",
        "max_participants": 10,
        "participants": ["james@mergington.edu", "benjamin@mergington.edu"]
    },
    "Debate Team": {
        "description": "Develop public speaking and argumentation skills",
        "schedule": "Fridays, 4:00 PM - 5:30 PM",
        "max_participants": 12,
        "participants": ["charlotte@mergington.edu", "henry@mergington.edu"]
    }
}


def verify_session(session_token: str) -> bool:
    """Verify if a session token is valid"""
    if session_token not in active_sessions:
        return False
    # Check if session has expired (1 hour expiration)
    if datetime.now() > active_sessions[session_token]["expires_at"]:
        del active_sessions[session_token]
        return False
    return True


@app.get("/")
def root():
    return RedirectResponse(url="/static/index.html")


@app.post("/login", response_model=LoginResponse)
def login(credentials: LoginRequest):
    """Teacher login endpoint"""
    username = credentials.username
    password = credentials.password
    
    # Verify credentials
    if username not in teachers or teachers[username] != password:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    
    # Generate session token
    session_token = f"{username}_{datetime.now().timestamp()}"
    active_sessions[session_token] = {
        "username": username,
        "expires_at": datetime.now() + timedelta(hours=1)
    }
    
    return LoginResponse(
        session_token=session_token,
        message=f"Welcome, {username}!"
    )


@app.post("/logout")
def logout(session_token: str):
    """Teacher logout endpoint"""
    if session_token in active_sessions:
        del active_sessions[session_token]
    return {"message": "Logged out successfully"}


@app.get("/auth/status")
def auth_status(session_token: str = None):
    """Check if user is authenticated"""
    if session_token and verify_session(session_token):
        return {
            "authenticated": True,
            "username": active_sessions[session_token]["username"]
        }
    return {"authenticated": False}


@app.get("/activities")
def get_activities():
    return activities


@app.post("/activities/{activity_name}/signup")
def signup_for_activity(activity_name: str, email: str, session_token: str = None):
    """Sign up a student for an activity (requires teacher authentication)"""
    # Verify teacher is logged in
    if not session_token or not verify_session(session_token):
        raise HTTPException(status_code=401, detail="Teacher authentication required")
    
    # Validate activity exists
    if activity_name not in activities:
        raise HTTPException(status_code=404, detail="Activity not found")

    # Get the specific activity
    activity = activities[activity_name]

    # Validate student is not already signed up
    if email in activity["participants"]:
        raise HTTPException(
            status_code=400,
            detail="Student is already signed up"
        )

    # Add student
    activity["participants"].append(email)
    return {"message": f"Signed up {email} for {activity_name}"}


@app.delete("/activities/{activity_name}/unregister")
def unregister_from_activity(activity_name: str, email: str, session_token: str = None):
    """Unregister a student from an activity (requires teacher authentication)"""
    # Verify teacher is logged in
    if not session_token or not verify_session(session_token):
        raise HTTPException(status_code=401, detail="Teacher authentication required")
    
    # Validate activity exists
    if activity_name not in activities:
        raise HTTPException(status_code=404, detail="Activity not found")

    # Get the specific activity
    activity = activities[activity_name]

    # Validate student is signed up
    if email not in activity["participants"]:
        raise HTTPException(
            status_code=400,
            detail="Student is not signed up for this activity"
        )

    # Remove student
    activity["participants"].remove(email)
    return {"message": f"Unregistered {email} from {activity_name}"}
