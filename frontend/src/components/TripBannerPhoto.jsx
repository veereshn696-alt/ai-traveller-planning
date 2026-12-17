import { useState, useEffect } from "react";
import { fetchDestinationPhotos } from "../utils/destinationMedia";

const TripBannerPhoto = ({ destination, emoji = "🌍" }) => {
  const [photoUrl, setPhotoUrl] = useState("");

  useEffect(() => {
    let active = true;
    fetchDestinationPhotos(destination, 1).then((urls) => {
      if (active && urls.length > 0) {
        setPhotoUrl(urls[0]);
      }
    });
    return () => {
      active = false;
    };
  }, [destination]);

  return (
    <div
      className="trip-card-banner"
      style={
        photoUrl
          ? {
              backgroundImage: `linear-gradient(to bottom, rgba(11, 15, 25, 0.25), rgba(11, 15, 25, 0.72)), url(${photoUrl})`,
              backgroundSize: "cover",
              backgroundPosition: "center"
            }
          : undefined
      }
    >
      <span className="card-badge">{emoji}</span>
    </div>
  );
};

export default TripBannerPhoto;
