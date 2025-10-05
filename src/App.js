import React, { useState } from 'react';
import "./App.css";
import axios from 'axios';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default marker icons for Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

const LocationPicker = ({ coordinates, setCoordinates }) => {
  useMapEvents({
    click(e) {
      setCoordinates({ lat: e.latlng.lat.toFixed(6), lng: e.latlng.lng.toFixed(6) });
    },
  });
  return coordinates.lat && coordinates.lng ? <Marker position={[coordinates.lat, coordinates.lng]} /> : null;
};

const App = () => {
  const [location, setLocation] = useState('');
  const [coordinates, setCoordinates] = useState({ lat: '', lng: '' });
  const [targetDate, setTargetDate] = useState(new Date());
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');

  const popularCities = [
    { name: 'New York City', lat: 40.7128, lng: -74.0060 },
    { name: 'London', lat: 51.5074, lng: -0.1278 },
    { name: 'Tokyo', lat: 35.6762, lng: 139.6503 },
    { name: 'Sydney', lat: -33.8688, lng: 151.2093 },
    { name: 'Paris', lat: 48.8566, lng: 2.3522 },
    { name: 'Los Angeles', lat: 34.0522, lng: -118.2437 }
  ];

  const handleCitySelect = (city) => {
    setLocation(city.name);
    setCoordinates({ lat: city.lat, lng: city.lng });
  };

  const handleLocationChange = async (e) => {
    const city = e.target.value;
    setLocation(city);

    if (city.trim().length > 2) {
      try {
        const res = await axios.get(`https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=1`);
        if (res.data.results && res.data.results.length > 0) {
          setCoordinates({ lat: res.data.results[0].latitude, lng: res.data.results[0].longitude });
        }
      } catch (err) {
        console.error("Geocoding failed", err);
      }
    }
  };

  const handlePredict = async () => {
    if (!coordinates.lat || !coordinates.lng) {
      setError('Please provide valid coordinates');
      return;
    }

    setLoading(true);
    setError('');
    setPrediction(null);

    try {
      const response = await axios.post('/api/predict/', {
        latitude: parseFloat(coordinates.lat),
        longitude: parseFloat(coordinates.lng),
        target_date: targetDate.toISOString().split('T')[0],
        location_name: location
      });
      setPrediction(response.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to get weather prediction');
    } finally {
      setLoading(false);
    }
  };

  const getConfidenceClass = (confidence) => {
    if (confidence >= 80) return 'confidence-high';
    if (confidence >= 60) return 'confidence-medium';
    return 'confidence-low';
  };

  return (
    <div className="container">
      <h1 className="title">🌦️ Weather Prediction</h1>
      <p className="subtitle">Get accurate weather predictions for any location and date</p>

      <div className="weather-card">
        <div className="form-grid">
          <div>
            <h3 className="section-title">📍 Location</h3>
            <div className="form-group">
              <label className="form-label">Location Name</label>
              <input type="text" className="form-control" value={location} onChange={handleLocationChange} placeholder="Enter city name" />
            </div>

            <div className="form-group">
              <label className="form-label">Popular Cities</label>
              <div className="city-grid">
                {popularCities.map((city, index) => (
                  <button key={index} className="city-btn" type="button" onClick={() => handleCitySelect(city)}>{city.name}</button>
                ))}
              </div>
            </div>

            <div className="coord-grid">
              <div className="form-group">
                <label className="form-label">Latitude</label>
                <input type="number" className="form-control" value={coordinates.lat} onChange={(e) => setCoordinates({...coordinates, lat: e.target.value})} placeholder="40.7128" step="0.0001" />
              </div>
              <div className="form-group">
                <label className="form-label">Longitude</label>
                <input type="number" className="form-control" value={coordinates.lng} onChange={(e) => setCoordinates({...coordinates, lng: e.target.value})} placeholder="-74.0060" step="0.0001" />
              </div>
            </div>

            <h3 className="section-title">🗺️ Pick Location on Map</h3>
            <MapContainer center={[20, 0]} zoom={2} className="map-container">
              <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <LocationPicker coordinates={coordinates} setCoordinates={setCoordinates} />
            </MapContainer>
          </div>

          <div>
            <h3 className="section-title">📅 Target Date</h3>
            <div className="form-group">
              <label className="form-label">Select Date</label>
              <DatePicker selected={targetDate} onChange={(date) => setTargetDate(date)} minDate={new Date()} maxDate={new Date(new Date().getFullYear() + 1, 11, 31)} className="form-control" dateFormat="yyyy-MM-dd" />
            </div>
          </div>
        </div>

        <div className="predict-btn-wrapper">
          <button className="btn" onClick={handlePredict} disabled={loading || !coordinates.lat || !coordinates.lng}>
            {loading ? 'Predicting...' : 'Predict Weather'}
          </button>
        </div>

        {error && <div className="error-message"><strong>Error:</strong> {error}</div>}
        {loading && <div className="loading"><div className="spinner"></div><span>Analyzing weather data...</span></div>}
      </div>

      {prediction && (
        <div className="weather-card">
          <div className="results-header">
            <h2>Weather Prediction Results</h2>
            <span className={`confidence-score ${getConfidenceClass(prediction.prediction_info.confidence)}`}>{prediction.prediction_info.confidence}% Confidence</span>
          </div>

          <div className="weather-summary">
            <div className="summary-text"><strong>{prediction.weather_summary.overall}</strong></div>
            <div className="summary-details">
              <span className="summary-badge">📍 {prediction.location.name}</span>
              <span className="summary-badge">📅 {prediction.prediction_info.target_date}</span>
              <span className="summary-badge">🔮 {prediction.prediction_info.days_ahead} days ahead</span>
              <span className="summary-badge">📊 {prediction.prediction_info.method}</span>
            </div>
          </div>

          <div className="results-tabs">
            {['overview', 'details'].map(tab => (
              <button key={tab} className={`tab-button ${activeTab === tab ? 'active' : ''}`} onClick={() => setActiveTab(tab)}>{tab.charAt(0).toUpperCase() + tab.slice(1)}</button>
            ))}
          </div>

          {activeTab === 'overview' && (
            <div className="weather-params">
              <div className="weather-param-card">
                <div className="param-icon">🌡️</div>
                <div className="param-value">{prediction.weather_prediction.temperature.max_celsius}°C</div>
                <div className="param-label">Max Temperature</div>
                <small>{prediction.weather_prediction.temperature.max_fahrenheit}°F</small>
              </div>

              <div className="weather-param-card">
                <div className="param-icon">🌡️</div>
                <div className="param-value">{prediction.weather_prediction.temperature.min_celsius}°C</div>
                <div className="param-label">Min Temperature</div>
                <small>{prediction.weather_prediction.temperature.min_fahrenheit}°F</small>
              </div>

              <div className="weather-param-card">
                <div className="param-icon">🌧️</div>
                <div className="param-value">{prediction.weather_prediction.precipitation.amount_mm} mm</div>
                <div className="param-label">Precipitation</div>
                <small>{prediction.weather_prediction.precipitation.amount_inches}" / {prediction.weather_prediction.precipitation.probability}</small>
              </div>

              <div className="weather-param-card">
                <div className="param-icon">💨</div>
                <div className="param-value">{prediction.weather_prediction.wind.speed_kmh} km/h</div>
                <div className="param-label">Wind Speed</div>
                <small>{prediction.weather_prediction.wind.speed_mph} mph</small>
              </div>
            </div>
          )}

          {activeTab === 'details' && (
            <div className="details-card">
              <h4>Prediction Details</h4>
              <div className="details-grid">
                <div><strong>Method:</strong> {prediction.prediction_info.method}</div>
                <div><strong>Data Source:</strong> {prediction.prediction_info.data_source}</div>
                <div><strong>Location:</strong> {prediction.location.name}</div>
                <div><strong>Coordinates:</strong> {prediction.location.latitude}, {prediction.location.longitude}</div>
                <div><strong>Temperature Desc:</strong> {prediction.weather_summary.temperature_description}</div>
                <div><strong>Precipitation:</strong> {prediction.weather_summary.precipitation_category}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default App;
