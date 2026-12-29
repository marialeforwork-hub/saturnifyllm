// Kết nối Firebase dùng chung cho index.html và admin.html.
// Các khóa dưới đây là khóa công khai của ứng dụng web, không phải mật khẩu.
// Dữ liệu được bảo vệ bằng đăng nhập và firestore.rules, không phải bằng cách giấu khóa.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";
import {
    getAuth, setPersistence, browserSessionPersistence, inMemoryPersistence, onAuthStateChanged,
    signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyBWAaxOqQHJQTFjp2hxkWwDCSvagb6KvSg",
    authDomain: "saturnifyllm.firebaseapp.com",
    projectId: "saturnifyllm",
    storageBucket: "saturnifyllm.firebasestorage.app",
    messagingSenderId: "679587062435",
    appId: "1:679587062435:web:f10555b0cbbdb9fb89d516",
    measurementId: "G-YV0NEJKNNH"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Đóng tab là hết phiên, như trước giờ.
const ready = setPersistence(auth, browserSessionPersistence).catch(() => {});

export const cleanCode = code => String(code || '').normalize('NFC').replace(/[\s-]+/g, '').toUpperCase();

// Học sinh chỉ nhập một mã. Mã đó là mật khẩu, còn tên tài khoản được suy ra từ mã,
// nên không cần giữ danh sách mã ở bất cứ đâu trong code.
async function emailForCode(code) {
    const bytes = new TextEncoder().encode(`saturnify:${cleanCode(code)}`);
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    const hex = [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    return `hs-${hex.slice(0, 32)}@saturnifyllm.firebaseapp.com`;
}

// Firebase bắt mật khẩu ít nhất 6 ký tự, nên mã ngắn (mã cũ có mã 4 ký tự) được nối thêm phần đầu.
function passwordForCode(code) {
    const clean = cleanCode(code);
    return clean.length < 6 ? `saturnify:${clean}` : clean;
}

export async function signInWithCode(code) {
    await ready;
    return signInWithEmailAndPassword(auth, await emailForCode(code), passwordForCode(code));
}

export async function signInAdmin(email, password) {
    await ready;
    return signInWithEmailAndPassword(auth, email.trim(), password);
}

export const signOutNow = () => signOut(auth);
export const onUser = callback => onAuthStateChanged(auth, callback);

// Hồ sơ { name, role, studentId } do admin tạo. Tài khoản không có hồ sơ thì không vào được gì.
export async function loadProfile(user) {
    const snapshot = await getDoc(doc(db, 'users', user.uid));
    return snapshot.exists() ? snapshot.data() : null;
}

// Chỉ admin đọc được đường dẫn này (xem firestore.rules).
export async function checkIsAdmin() {
    try {
        await getDoc(doc(db, 'adminCheck', 'ping'));
        return true;
    } catch (error) {
        if (error?.code === 'permission-denied') return false;
        throw error;
    }
}

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function createCode() {
    const picks = crypto.getRandomValues(new Uint32Array(10));
    const text = [...picks].map(pick => CODE_LETTERS[pick % CODE_LETTERS.length]).join('');
    return `${text.slice(0, 5)}-${text.slice(5)}`;
}

// Tạo tài khoản học sinh trên một kết nối phụ để admin không bị đăng xuất.
let secondApp = null;
const getSecondApp = () => secondApp ||= initializeApp(firebaseConfig, 'tao-tai-khoan');
let creatorAuth = null;
async function getCreatorAuth() {
    if (!creatorAuth) {
        creatorAuth = getAuth(getSecondApp());
        await setPersistence(creatorAuth, inMemoryPersistence);
    }
    return creatorAuth;
}

// Mã này có đúng là mã của tài khoản uid không.
export async function isCodeOf(uid, code) {
    const second = await getCreatorAuth();
    try {
        const { user } = await signInWithEmailAndPassword(second, await emailForCode(code), passwordForCode(code));
        await signOut(second);
        return user.uid === uid;
    } catch (error) {
        if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(error?.code)) return false;
        throw error;
    }
}

// Đọc thử khi chưa đăng nhập: đọc được tức là firestore.rules chưa được dán. Không rõ (mất mạng) thì trả về null.
export async function isDataOpen() {
    try {
        await getDoc(doc(getFirestore(getSecondApp()), 'adminCheck', 'ping'));
        return true;
    } catch (error) {
        return error?.code === 'permission-denied' ? false : null;
    }
}

export async function createStudentAccount(code) {
    const creatorAuth = await getCreatorAuth();
    const login = [creatorAuth, await emailForCode(code), passwordForCode(code)];
    let user;
    try {
        ({ user } = await createUserWithEmailAndPassword(...login));
    } catch (error) {
        if (error?.code !== 'auth/email-already-in-use') throw error;
        // Mã từng được tạo. Nếu em giữ mã đó đã bị khóa hoặc đổi mã thì dùng lại được.
        ({ user } = await signInWithEmailAndPassword(...login));
    }
    await signOut(creatorAuth);
    if ((await getDoc(doc(db, 'users', user.uid))).exists()) {
        throw Object.assign(new Error('Mã đang có người dùng'), { code: 'code-taken' });
    }
    return user.uid;
}

export function explainAuthError(error) {
    return {
        'auth/invalid-credential': 'Sai mã hoặc mật khẩu.',
        'auth/wrong-password': 'Sai mã hoặc mật khẩu.',
        'auth/user-not-found': 'Sai mã hoặc mật khẩu.',
        'auth/invalid-email': 'Email chưa đúng.',
        'auth/missing-password': 'Chưa nhập mật khẩu.',
        'auth/user-disabled': 'Tài khoản này đã bị khóa.',
        'auth/too-many-requests': 'Nhập sai nhiều lần quá. Đợi vài phút rồi thử lại.',
        'auth/network-request-failed': 'Mất mạng. Kiểm tra kết nối rồi thử lại.',
        'auth/operation-not-allowed': 'Firebase chưa bật đăng nhập Email/Password.',
        'auth/configuration-not-found': 'Firebase chưa bật Authentication.',
        'code-taken': 'Mã này đang có học sinh dùng. Chọn mã khác.',
        'permission-denied': 'Tài khoản này không có quyền.'
    }[error?.code] || 'Chưa đăng nhập được. Thử lại sau ít phút.';
}
