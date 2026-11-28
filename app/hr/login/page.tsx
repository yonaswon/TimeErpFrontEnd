'use client';
import { OtpLogin } from '@/Components/AuthComponents/OtpLogin';

export default function HRLoginPage() {
    return (
        <div className="min-h-screen bg-[#F7F4EE] dark:bg-[#151412] transition-colors duration-300 flex items-center justify-center p-4">
            <OtpLogin client="hr" />
        </div>
    );
}
