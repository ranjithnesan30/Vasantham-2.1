# How to Fix "Permission Denied" Error

If you see the error **"Please check your Firebase Configuration"** or **"Permission Denied"**, it means your database is locked. You need to open it so your website can save data.

## Step 1: Go to Firebase Console
1. Open [console.firebase.google.com](https://console.firebase.google.com/).
2. Click on your project (**Vasantham**).

## Step 2: Open Firestore Rules
1. In the left menu, click **Build** > **Firestore Database**.
2. Click the **Rules** tab at the top (next to Data, Indexes).

## Step 3: Change the Rules
You will see code that looks like this:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

**Change `if false;` to `if true;`**

It should look like this:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

## Step 4: Save
1. Click the **Publish** button.
2. Wait 1 minute.
3. Refresh your website. The error should disappear!
