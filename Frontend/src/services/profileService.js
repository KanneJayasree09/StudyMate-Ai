
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";

// Save student profile information
export const saveUserProfile = async (user, profileData) => {
  if (!user) {
    throw new Error("User is not logged in.");
  }

  const userRef = doc(db, "users", user.uid);

  await setDoc(
    userRef,
    {
      fullName: profileData.fullName || user.displayName || "",
      email: user.email || "",
      phoneNumber: profileData.phoneNumber || user.phoneNumber || "",
      loginMethod: user.providerData
        .map((provider) => provider.providerId)
        .join(", "),
      university: profileData.university || "",
      studyProgram: profileData.studyProgram || "",
      about: profileData.about || "",
      avatar: profileData.avatar || "",
      photoData: profileData.photoData || "",
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
};

// Get student profile information
export const getUserProfile = async (userId) => {
  const userRef = doc(db, "users", userId);
  const snapshot = await getDoc(userRef);

  return snapshot.exists() ? snapshot.data() : null;
};
