import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { WeatherBundle, getWeatherInfo } from './weatherApi';

export function downloadCorporateWeatherPdf(
  weather: WeatherBundle,
  unit: 'C' | 'F',
  userName: string
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const formatTemp = (c: number) =>
    unit === 'C' ? `${Math.round(c)}°${unit}` : `${Math.round((c * 9) / 5 + 32)}°${unit}`;
  const formatSpeed = (kmh: number) =>
    unit === 'C' ? `${Math.round(kmh)} km/h` : `${Math.round(kmh * 0.621371)} mph`;

  const info = getWeatherInfo(weather.current.weatherCode);
  const reportId = `ATM-${Date.now().toString().slice(-8)}`;
  const generatedDate = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // 1. Top Corporate Masthead (Amazon Invoice / Statement Style)
  doc.setFillColor(15, 23, 42);
  doc.rect(14, 14, 182, 18, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('ATMOS PRO — METEOROLOGICAL TELEMETRY STATEMENT', 18, 25);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Report ID: ${reportId}`, 192, 25, { align: 'right' });

  // 2. Two-Column Metadata Summary Box
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.rect(14, 35, 182, 26, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('MONITORED LOCATION & COORDINATES', 18, 41);
  doc.text('REPORT DETAILS & DATA SOURCE', 110, 41);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Location: ${weather.locationName}`, 18, 47);
  doc.text(
    `GPS Coordinates: ${weather.latitude.toFixed(4)}° N, ${weather.longitude.toFixed(4)}° E`,
    18,
    52
  );
  doc.text(`Prepared For: ${userName}`, 18, 57);

  doc.text(`Generated On: ${generatedDate}`, 110, 47);
  doc.text(`Telemetry Synced: ${weather.fetchedAt}`, 110, 52);
  doc.text(`Provider: ${weather.provider}`, 110, 57);

  // 3. Section 1: Current Observation Summary Table
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('1. Current Atmospheric Observation Summary', 14, 70);

  autoTable(doc, {
    startY: 73,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42] as [number, number, number],
 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Metric', 'Recorded Value', 'Metric', 'Recorded Value']],
    body: [
      ['Sky Condition', info.label, 'Humidity / Dew Point', `${weather.current.humidity}% / ${formatTemp(weather.current.dewPoint)}`],
      ['Current Temperature', formatTemp(weather.current.temp), 'Wind Speed & Gusts', `${formatSpeed(weather.current.windSpeed)} (Gusts ${formatSpeed(weather.current.windGusts)})`],
      ['Feels-Like Temp', formatTemp(weather.current.feelsLike), 'Barometric Pressure', `${Math.round(weather.current.pressure)} hPa (${weather.current.pressureTrend})`],
      ['Today High / Low', `${formatTemp(weather.daily.maxTemp.at(0) ?? 0)} / ${formatTemp(weather.daily.minTemp.at(0) ?? 0)}`, 'UV Index / Visibility', `${weather.current.uvIndex.toFixed(1)} / ${weather.current.visibility.toFixed(1)} km`],
      ['Air Quality (US AQI)', `${weather.aqi.usAqi} (PM2.5: ${weather.aqi.pm25.toFixed(1)} µg/m³)`, 'Astronomical Phase', `${weather.moon.phaseName} (${weather.moon.illumination}%)`],
    ],
  });

  // 4. Section 2: 7-Day Forecast Schedule Table
  const afterFirstTable = (doc as any).lastAutoTable.finalY + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('2. 7-Day Forecast Schedule & Precipitation Outlook', 14, afterFirstTable);

  const dailyRows = weather.daily.time.slice(0, 7).map((dateStr, idx) => {
    const dInfo = getWeatherInfo(weather.daily.weatherCode.at(idx) ?? 0);
    const formattedDay = new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return [
      idx === 0 ? `${formattedDay} (Today)` : formattedDay,
      dInfo.label,
      formatTemp(weather.daily.maxTemp.at(idx) ?? 0),
      formatTemp(weather.daily.minTemp.at(idx) ?? 0),
      `${weather.daily.precipProbMax.at(idx) ?? 0}%`,
      `${(weather.daily.precipSum.at(idx) ?? 0).toFixed(1)} mm`,
      formatSpeed(weather.daily.windMax.at(idx) ?? 0),
    ];
  });

  autoTable(doc, {
    startY: afterFirstTable + 3,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42] as [number, number, number],
 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [['Date', 'Condition', 'High', 'Low', 'Rain Prob.', 'Rain Vol.', 'Max Wind']],
    body: dailyRows,
  });

  // 5. Official Verification Footer
  const finalY = (doc as any).lastAutoTable.finalY + 10;
  doc.setDrawColor(203, 213, 225);
  doc.line(14, finalY, 196, finalY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'This meteorological statement was automatically generated by Atmos Pro Weather Intelligence using verified Open-Meteo telemetry.',
    14,
    finalY + 5
  );
  doc.text('Atmos Pro Enterprise Weather Platform • Official Digital Telemetry Record', 14, finalY + 9);

  const safeCity = weather.locationName.replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(`Atmos_Pro_Report_${safeCity}.pdf`);
}
