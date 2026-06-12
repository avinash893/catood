import React from 'react';
import VideoChatSection from '../components/VideoChatSection';
import './VideoChatPage.css'; // Optional: for page-specific styles

function VideoChatPage() {
  return (
    <div className="videochat-page">
      {/* The functional WebRTC component is rendered here */}
      <VideoChatSection />
    </div>
  );
}

export default VideoChatPage;