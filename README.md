# StudyMate AI – Your Personal AI Learning Assistant

**Learn smarter. Prepare better. Achieve more.**

StudyMate AI is an AI-powered web application designed to help students organize their learning, understand complex topics, prepare for examinations, and track their academic progress in one place.

The application combines Artificial Intelligence with a personalized study management system to make learning more organized, interactive, and efficient.

## Project Overview

StudyMate AI provides students with an integrated learning environment featuring AI-powered study assistance, automated quiz generation, voice-based tutoring, study planning, examination scheduling, and personal learning progress tracking.

The application uses a modern web development stack with React, JavaScript, Node.js, Express.js, Firebase, and Google's Gemini AI.


## Application Screenshots

### Dashboard

The dashboard provides an overview of study activities, upcoming examinations, and completed tasks.

![StudyMate AI Dashboard](screenshots/dashboard.png)

## Key Features

### 1. Dashboard
- Provides a centralized overview of learning activities.
- Displays today's study tasks and upcoming examinations.
- Tracks completed study tasks.
- Provides quick navigation to important application features.

### 2. AI Study Chat
- Allows students to ask academic questions.
- Provides AI-generated explanations.
- Helps students understand programming and technical concepts.
- Uses Google's Gemini AI for intelligent responses.

### 3. AI Voice Tutor
- Provides AI-powered topic explanations.
- Allows students to enter a topic or paste study material.
- Supports different explanation levels, including Beginner, Simple, Detailed, and Exam Preparation.
- Helps students understand difficult subjects through guided explanations.

### 4. AI Quiz Generator
- Generates quizzes based on selected study topics.
- Creates 10 questions for each quiz.
- Helps students evaluate their knowledge.
- Saves quiz results and tracks learning performance.

### 5. Study Planner
- Allows students to organize daily study activities.
- Supports manual study task creation.
- Provides AI-assisted study plan generation.
- Helps students manage their examination preparation.

### 6. Calendar and Examination Management
- Allows students to add and manage examinations.
- Displays upcoming examination schedules.
- Helps students keep track of important academic dates.

### 7. Notes Summary
- Helps students work with study notes.
- Supports AI-powered summarization.
- Makes revision and information management easier.

### 8. Saved Notes and Bin
- Stores important study notes.
- Provides access to saved learning materials.
- Allows students to manage deleted notes.

### 9. Learning Progress
- Tracks quiz performance and completed activities.
- Displays learning statistics.
- Helps students monitor their academic progress.

### 10. User Profile and Settings
- Supports personalized user profiles.
- Provides profile picture and avatar customization.
- Includes light and dark themes.
- Supports personalized background customization.

### 11. Notification System
- Provides reminders for upcoming examinations.
- Notifies students about pending learning activities.
- Helps students stay updated with their study progress.

### 12. Firebase Authentication
- Supports email and password authentication.
- Supports Google sign-in.
- Supports phone number authentication.
- Provides user-specific data management through Firebase.

## Technologies Used

| Category | Technologies |
|---|---|
| Frontend | React.js, JavaScript, HTML5, CSS3 |
| Build Tool | Vite |
| Backend | Node.js, Express.js |
| Database | Firebase Firestore |
| Authentication | Firebase Authentication |
| Artificial Intelligence | Google Gemini AI |
| API Testing | Postman |
| Version Control | Git and GitHub |

## Project Structure

```text
StudyMate-Ai/
│
├── Backend/
│   ├── controllers/
│   ├── routes/
│   ├── app.js
│   └── server.js
│
├── Frontend/
│   ├── public/
│   ├── src/
│   │   ├── auth/
│   │   ├── components/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
├── package.json
└── package-lock.json
```

## Installation and Setup

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- Git
- A Firebase project
- A Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/KanneJayasree09/StudyMate-Ai.git
```

### 2. Navigate to the Project

```bash
cd StudyMate-Ai
```

### 3. Install Backend Dependencies

```bash
cd Backend
npm install
```

Create a `.env` file inside the Backend folder and configure your Gemini API key using the environment variable name expected by the backend code.

### 4. Start the Backend Server

```bash
npm start
```

The backend server runs on:

```text
http://localhost:5000
```

### 5. Install Frontend Dependencies

Open another terminal:

```bash
cd Frontend
npm install
```

Configure Firebase using your own Firebase project credentials and the configuration expected by the frontend code.

### 6. Start the Frontend Application

```bash
npm run dev
```

Open the local development URL displayed in your terminal, usually:

```text
http://localhost:5173
```

## Security

- API keys and environment variables are excluded from version control.
- Firebase credentials should be configured locally.
- Firestore security rules restrict access to user-specific data.
- Never commit private service account credentials or API keys to GitHub.

## Future Improvements

- Enhanced AI-powered personalized learning recommendations.
- Improved voice-based learning interactions.
- Advanced academic performance analytics.
- More personalized study recommendations.
- Additional learning and revision tools.

## Project Information

**Project Name:** StudyMate AI – Your Personal AI Learning Assistant

**Project Type:** Full-Stack Web Application

**Development Focus:** Artificial Intelligence, Web Development, Student Productivity, and Learning Management.

**Developer:** Kanne Jaya Sree

## License

This project is available for educational and portfolio purposes. A formal license has not yet been added.

---

**Learn smarter. Prepare better. Achieve more.**