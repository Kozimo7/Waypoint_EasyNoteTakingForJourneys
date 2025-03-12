import React from "react"
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home/Home";
import Login from "./pages/Login/Login";
import SignUp from "./pages/SignUp/SignUp";
import NotePage from "./pages/Note/NotePage";
import { ThemeProvider } from "./context/ThemeContext";

const routes = (
  <Router>
    <Routes>
      <Route path="/dashboard" exact element={<Home />} />
      <Route path="/" exact element={<Home />} />
      <Route path="/note/:id" exact element={<NotePage />} />
      <Route path="/login" exact element={<Login />} />
      <Route path="/signup" exact element={<SignUp />} />
    </Routes>
  </Router>
)

const App = () => {
  return (
    <ThemeProvider>
      <div className="min-h-screen transition-colors dark:bg-slate-900">{routes}</div>
    </ThemeProvider>
  )
}

export default App;