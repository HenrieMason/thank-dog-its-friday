import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const scriptUrl = process.env.GOOGLE_SCRIPT_URL;
    const secret = process.env.GOOGLE_SCRIPT_SECRET;

    if (!scriptUrl || !secret) {
      console.error("Missing Google Script configuration");

      return NextResponse.json(
        { error: "Booking service is not configured." },
        { status: 500 }
      );
    }

    const data = await request.json();

    // Validate service
    const service = data.service;

    if (!["pet", "farm", "walk"].includes(service)) {
      return NextResponse.json(
        { error: "Please select a valid service." },
        { status: 400 }
      );
    }

    // Validate contact information
    if (
      !data.fullName?.trim() ||
      !data.email?.trim() ||
      !/^\(\d{3}\) \d{3}-\d{4}$/.test(data.phone || "") ||
      !data.streetAddress?.trim() ||
      !data.city?.trim() ||
      !/^\d{5}$/.test(data.zipCode || "")
    ) {
      return NextResponse.json(
        { error: "Please complete your contact information." },
        { status: 400 }
      );
    }

    // Validate pet details
    const count = Number(data.petCount);
    const pets = data.pets;
    const maxPets = service === "farm" ? 10 : 5;

    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > maxPets ||
      !Array.isArray(pets) ||
      pets.length !== count ||
      pets.some(
        (pet) =>
          !pet.name?.trim() ||
          !pet.breed?.trim() ||
          !["yes", "no"].includes(pet.allergies) ||
          !["yes", "no"].includes(pet.medications) ||
          (pet.allergies === "yes" &&
            !pet.allergyDetails?.trim()) ||
          (pet.medications === "yes" &&
            !pet.medicationDetails?.trim())
      )
    ) {
      return NextResponse.json(
        { error: "Please complete all required pet details." },
        { status: 400 }
      );
    }

    // Validate booking dates
    const { startDate, endDate, startTime, endTime } = data;

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (
      !datePattern.test(startDate || "") ||
      !datePattern.test(endDate || "")
    ) {
      return NextResponse.json(
        { error: "Please select valid booking dates." },
        { status: 400 }
      );
    }

    const start = new Date(`${startDate}T00:00:00Z`);
    const end = new Date(`${endDate}T00:00:00Z`);

    const validDate = (date: Date, value: string) =>
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value;

    const todayPacific = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Los_Angeles",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    if (
      !validDate(start, startDate) ||
      !validDate(end, endDate) ||
      startDate < todayPacific ||
      endDate < startDate
    ) {
      return NextResponse.json(
        { error: "Please choose valid future dates." },
        { status: 400 }
      );
    }

    // Calculate number of booking days
    const dayCount =
      Math.round(
        (end.getTime() - start.getTime()) / 86400000
      ) + 1;

    // Determine visits per day
    const walkCount = Number(data.walkCount);

    if (
      service === "walk" &&
      (!Number.isInteger(walkCount) ||
        walkCount < 1 ||
        walkCount > 5)
    ) {
      return NextResponse.json(
        { error: "Please select a valid number of walks." },
        { status: 400 }
      );
    }

    const visitsPerDay =
      service === "pet"
        ? 3
        : service === "farm"
          ? 2
          : walkCount;

    // Validate customizable visit times
    const visitTimes = data.visitTimes;

    const timePattern =
      /^(?:[1-9]|1[0-2]):(?:00|15|30|45) (AM|PM)$/;

    if (
      !Array.isArray(visitTimes) ||
      visitTimes.length !== visitsPerDay ||
      visitTimes.some(
        (time) =>
          typeof time !== "string" ||
          !timePattern.test(time)
      ) ||
      new Set(visitTimes).size !== visitsPerDay
    ) {
      return NextResponse.json(
        { error: "Please select valid and unique visit times." },
        { status: 400 }
      );
    }

    // Convert times into minutes for chronological sorting
    const timeToMinutes = (time: string) => {
      const [clock, period] = time.split(" ");
      const [hours, minutes] = clock.split(":").map(Number);

      return (
        (hours % 12) * 60 +
        minutes +
        (period === "PM" ? 720 : 0)
      );
    };

    const sortedTimes = [...visitTimes].sort(
      (a, b) => timeToMinutes(a) - timeToMinutes(b)
    );

    const firstVisit = sortedTimes.indexOf(startTime);
    const lastVisit = sortedTimes.indexOf(endTime);

    if (
      firstVisit === -1 ||
      lastVisit === -1 ||
      (dayCount === 1 && firstVisit > lastVisit)
    ) {
      return NextResponse.json(
        { error: "Please select valid starting and ending visits." },
        { status: 400 }
      );
    }

    // Calculate total visits
    const totalVisits =
      (dayCount - 1) * visitsPerDay +
      lastVisit -
      firstVisit +
      1;

    if (totalVisits < 1) {
      return NextResponse.json(
        { error: "Please select at least one visit." },
        { status: 400 }
      );
    }

    // Calculate service pricing
    const additionalPets = Math.max(0, count - 1);

    const rate =
      service === "farm"
        ? 90
        : service === "pet"
          ? 100 + additionalPets * 5
          : 25 + additionalPets * 5;

    const total =
      service === "walk"
        ? totalVisits * rate
        : dayCount * rate;

    // Prepare Google Sheets payload
    const payload = {
      ...data,
      petCount: count,
      walkCount: service === "walk" ? walkCount : null,
      visitTimes: sortedTimes,
      startTime,
      endTime,
      startPeriod: startTime,
      endPeriod: endTime,
      dayCount,
      totalVisits,
      rate,
      total,
      secret,
    };

    // Send booking to Google Apps Script
    const response = await fetch(scriptUrl, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify(payload),
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(
        `Google Script returned ${response.status}`
      );
    }

    const result = await response.json();

    if (result.success !== true) {
      throw new Error("Google Script rejected the booking.");
    }

    return NextResponse.json({
      success: true,
      message: "Your booking request was submitted successfully!",
    });
  } catch (error) {
    console.error("Booking submission error:", error);

    return NextResponse.json(
      { error: "Unable to send your request. Please try again." },
      { status: 500 }
    );
  }
}