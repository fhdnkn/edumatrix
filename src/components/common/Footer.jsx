import React, { useState, useEffect } from 'react';
import { Facebook, Instagram, Linkedin, MessageCircle } from 'lucide-react';
import { fetchSetting } from '../../lib/api/settings';
import { Link } from 'react-router-dom';

const Footer = ({
    textColor = "text-gray-600",
    subTextColor = "text-gray-500",
    socialBg = "bg-gray-900",
    socialIconColor = "text-white"
}) => {
    const [links, setLinks] = useState({
        facebook: "https://www.facebook.com/ahmed.ibrahim.338813/",
        whatsapp: "#",
        linkedin: "#",
        instagram: "#"
    });

    useEffect(() => {
        const loadLinks = async () => {
            const storedLinks = await fetchSetting('footer_links');
            if (storedLinks) {
                setLinks(prev => ({
                    facebook: storedLinks.facebook || prev.facebook,
                    whatsapp: storedLinks.whatsapp || "#",
                    linkedin: storedLinks.linkedin || "#",
                    instagram: storedLinks.instagram || "#"
                }));
            }
        };
        loadLinks();
    }, []);

    const socialLinks = [
        { Icon: Facebook, href: links.facebook },
        { Icon: MessageCircle, href: links.whatsapp },
        { Icon: Linkedin, href: links.linkedin },
        { Icon: Instagram, href: links.instagram }
    ];

    return (
        <div className="text-center py-6 w-full mt-auto">
            <p className={`text-sm font-medium ${textColor} mb-2`}>
                جميع الحقوق محفوظة لـ EduMatrix
            </p>
            <div className="flex flex-col items-center gap-1">
                <p className={`text-[16px] ${subTextColor} dir-ltr font-sans`}>
                    &copy; Ahmed Ibrahim
                </p>
                <div className="flex items-center gap-3">
                    {socialLinks.map((item, index) => (
                        <a
                            key={index}
                            href={item.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`${socialBg} ${socialIconColor} w-3.5 h-3.5 rounded-full flex items-center justify-center hover:opacity-80 transition-all transform hover:scale-110 shadow-sm`}
                        >
                            <item.Icon className="w-2 h-2" />
                        </a>
                    ))}
                </div>
                <Link to="/privacy" className={`text-xs ${subTextColor} hover:text-indigo-600 hover:underline mt-1 transition-colors border-b border-transparent`}>
                    سياسة الخصوصية
                </Link>
            </div>
        </div>
    );
};

export default Footer;
