import React, { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import HomePage from "./HomePage";
import AboutPage from "./AboutPage";
import BuildPage from "./BuildPage";
import SaveBuildPage from "./SaveBuildPage";
import PlayPage from "./PlayPage";
import LatestStagesPage from "./LatestStagesPage";
import ProfilePage from "./ProfilePage";
import UserPage from "./UserPage";
import NavBar from "./NavBar";
import Footer from "./Footer";
import { installButtonSounds } from "./uiSounds";
// Last, so the arcade theme overrides the base styles.
import "./pixel.css";

function App() {
  // A soft brick click on every button press, site-wide.
  useEffect(() => installButtonSounds(), []);

  return (
    <div>
      <NavBar />
      <Routes>
        <Route path="/" element={<HomePage />} />
        {/* Old link from the previous home page. */}
        <Route path="/train" element={<Navigate to="/" replace />} />
        <Route path="/build" element={<BuildPage />} />
        <Route path="/save" element={<SaveBuildPage />} />
        {/* The same page, editing a stage that is already stored. */}
        <Route path="/save/:id" element={<SaveBuildPage />} />
        <Route path="/play/:id" element={<PlayPage />} />
        <Route path="/stages" element={<LatestStagesPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        {/* txokas.com/<handle>. Static routes always win over this one, and
            src/handles.js RESERVED stops a handle from naming any of them. */}
        <Route path="/:handle" element={<UserPage />} />
      </Routes>
      <Footer />
    </div>
  );
}

export default App;
