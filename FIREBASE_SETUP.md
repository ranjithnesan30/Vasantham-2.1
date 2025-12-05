# How to Set Up Google Firebase for Your Website

Follow these steps to create a database and connect it to your website.

## Step 1: Create a Firebase Project
1. Go to the [Firebase Console](https://console.firebase.google.com/).
2. Click **"Add project"** (or "Create a project").
3. Enter a name for your project (e.g., "Vasantham Office").
4. Toggle off "Google Analytics" (you don't need it for this) and click **"Create project"**.
5. Wait for it to finish and click **"Continue"**.

## Step 2: Create the Database (Firestore)
1. In the left sidebar menu, click on **"Build"** and then select **"Firestore Database"**.
2. Click the **"Create database"** button.
3. Choose a location (e.g., `asia-south1` for Mumbai/India) and click **"Next"**.
4. **Important**: Select **"Start in test mode"** for now.
   * *Note: Test mode allows anyone with the link to read/write for 30 days. Since this is an internal office tool, this is the easiest way to start. Later you can secure it.*
5. Click **"Create"**.

## Step 3: Get Your Configuration Code
1. Click the **Project Overview** (gear icon) or "Project settings" in the top left.
2. Scroll down to the "Your apps" section.
3. Click the **Web icon** `</>` (it looks like code brackets).
4. Enter a nickname (e.g., "OfficeApp") and click **"Register app"**.
5. You will see a code block with `const firebaseConfig = { ... };`.
6. **Copy only the content inside the `{ }` brackets** (apiKey, authDomain, etc.).

## Step 4: Paste into Your Code
1. Open the `app.js` file on your computer.
2. Look for the section at the top that says `// PASTE YOUR FIREBASE CONFIGURATION HERE`.
3. Replace the placeholder values with the code you copied from Firebase.

It should look like this:
```javascript
const firebaseConfig = {
    apiKey: "AIzaSyD...",
    authDomain: "vasantham-office.firebaseapp.com",
    projectId: "vasantham-office",
    storageBucket: "vasantham-office.appspot.com",
    messagingSenderId: "123456789",
    appId: "1:123456789:web:abcdef..."
};
```

## Step 5: Run Your Website
1. Save the `app.js` file.
2. Open `index.html` in your browser.
3. Try adding a customer. It should now save to the cloud!
4. Open the website on another computer/phone to see the data appear instantly.
