import { NextResponse, after } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { generateChatReply } from '@/lib/bot/geminiService';
import { getLiveMenuContext } from '@/lib/bot/menuContext';
import { handleConfirmBooking, handleRescheduleBooking, handleCancelBooking, formatDateForSheet } from '@/lib/bot/bookingHandler';

export const maxDuration = 60;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceClient = createClient(supabaseUrl, serviceKey);

// Hàm hỗ trợ delay
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Tra cứu tên tài khoản / @username của khách từ Meta Graph API (chủ yếu cho Instagram)
 */
async function fetchCustomerProfile(psid, pageAccessToken, platform = 'facebook') {
  if (!psid) return null;
  const isInstagram = platform === 'instagram';
  const token = isInstagram
    ? (pageAccessToken || process.env.INSTAGRAM_ACCESS_TOKEN)
    : (pageAccessToken || process.env.FACEBOOK_PAGE_ACCESS_TOKEN);
  if (!token) return null;

  const fields = isInstagram ? 'name,username' : 'name,first_name,last_name';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`https://graph.facebook.com/v27.0/${psid}?fields=${fields}&access_token=${token}`, {
      signal: controller.signal
    });
    const data = await res.json();
    if (data.error) return null;
    const name = data.name || `${data.first_name || ''} ${data.last_name || ''}`.trim();
    const username = data.username || '';
    if (!name && !username) return null;
    return { name, username };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function splitMessageChunks(text, maxLen) {
  if (!text || text.length <= maxLen) return [text];

  if (text.includes('\n———\n')) {
    const sections = text.split('\n———\n').map(s => s.trim()).filter(Boolean);
    if (sections.every(s => s.length <= maxLen)) {
      return sections;
    }
  }

  const chunks = [];
  let remaining = text.trim();
  while (remaining.length > maxLen) {
    let splitIdx = remaining.lastIndexOf('\n', maxLen);
    if (splitIdx < maxLen * 0.5) splitIdx = remaining.lastIndexOf(' ', maxLen);
    if (splitIdx <= 0) splitIdx = maxLen;
    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

/**
 * Gửi tin nhắn Facebook Messenger hoặc Instagram Direct qua Graph API
 */
async function sendFacebookMessage(psid, text, pageAccessToken, platform = 'facebook') {
  if (!psid || !text) return;

  const isInstagram = platform === 'instagram';
  const token = isInstagram
    ? (process.env.INSTAGRAM_ACCESS_TOKEN || pageAccessToken)
    : (pageAccessToken || process.env.FACEBOOK_PAGE_ACCESS_TOKEN);

  if (!token) {
    console.error(`Thiếu token gửi tin nhắn (${platform})`);
    return;
  }

  const endpoint = isInstagram
    ? `https://graph.facebook.com/v27.0/${process.env.INSTAGRAM_ACCOUNT_ID || '17841468830487241'}/messages?access_token=${token}`
    : `https://graph.facebook.com/v27.0/me/messages?access_token=${token}`;

  const maxLen = isInstagram ? 950 : 1900;
  const chunks = splitMessageChunks(text, maxLen);
  let lastData = null;

  for (const chunk of chunks) {
    const bodyPayload = {
      recipient: { id: psid },
      message: { 
        text: chunk,
        metadata: 'BOT_AUTOREPLY'
      }
    };

    if (!isInstagram) {
      bodyPayload.messaging_type = 'RESPONSE';
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload)
    });
    const data = await response.json();
    if (data.error) {
      console.error(`Lỗi khi gửi ${platform} message:`, data.error);
    }
    lastData = data;
  }
  return lastData;
}

/**
 * GET Handler: Xác thực Meta Webhook khi cài đặt trên Facebook Developer Portal
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  const verifyToken = process.env.META_VERIFY_TOKEN || 'lentrecote_bot_verify_token_2026';

  if (mode === 'subscribe' && token === verifyToken) {
    console.log('✅ Meta Webhook xác thực thành công!');
    return new Response(challenge, { status: 200 });
  }

  return new Response('Forbidden', { status: 403 });
}

/**
 * Xử lý ngầm hội thoại của khách sau khi đã trả 200 OK cho Meta
 */
async function processIncomingMessage({ senderPsid, text, platform }) {
  try {
    const isInstagram = platform === 'instagram';
    let pageAccessToken = isInstagram
      ? (process.env.INSTAGRAM_ACCESS_TOKEN || process.env.FACEBOOK_PAGE_ACCESS_TOKEN)
      : process.env.FACEBOOK_PAGE_ACCESS_TOKEN;

    let botCustomPrompt = '';
    let isTestMode = false;
    let sheetUrl = null;
    let teleChatId = process.env.TELEGRAM_CHAT_ID;

    // 0. Kiểm tra Cài đặt Site Settings (Bật/Tắt Bot & Chế độ Test Whitelist)
    try {
      const { data: settingsData } = await serviceClient.from('site_settings').select('key, value');
      if (settingsData) {
        const settings = {};
        settingsData.forEach(s => settings[s.key] = s.value);
        botCustomPrompt = settings.bot_system_prompt || '';
        isTestMode = settings.facebook_test_mode === 'true';
        sheetUrl = isTestMode ? settings.test_google_sheet_url : settings.google_sheet_url;
        if (isTestMode && settings.facebook_test_chat_id) {
          teleChatId = settings.facebook_test_chat_id;
        }

        // Lấy token Instagram từ DB nếu có
        if (isInstagram && settings.instagram_access_token) {
          pageAccessToken = settings.instagram_access_token;
        }

        // Nếu Bot bị tắt trong Admin Settings
        if (settings.facebook_bot_active === 'false') {
          console.log('Bot đang ở chế độ TẮT (facebook_bot_active = false)');
          return;
        }

        // Nếu bật chế độ Whitelist (Chỉ cho phép Tester thử nghiệm)
        if (settings.facebook_whitelist_only === 'true') {
          const whitelist = (settings.facebook_whitelist_psids || '')
            .split(',')
            .map(id => id.trim())
            .filter(Boolean);

          // Nếu có danh sách whitelist mà PSID hiện tại không nằm trong đó thì bỏ qua
          if (whitelist.length > 0 && !whitelist.includes(senderPsid)) {
            console.log(`PSID ${senderPsid} không nằm trong danh sách Whitelist Tester. Bỏ qua không trả lời.`);
            return;
          }
        }
      }
    } catch (settingsErr) {
      console.error('Lỗi khi kiểm tra site_settings trong meta-webhook:', settingsErr);
    }

    // 1. Kiểm tra / Khởi tạo Conversation trong Database
    let { data: conv } = await serviceClient
      .from('bot_conversations')
      .select('*')
      .eq('sender_psid', senderPsid)
      .maybeSingle();

    if (!conv) {
      const { data: newConv } = await serviceClient
        .from('bot_conversations')
        .insert([{ sender_psid: senderPsid, platform: platform }])
        .select()
        .single();
      conv = newConv;
    }

    // 2. Kiểm tra Human Handover: Nếu nhân viên đang chat tay (paused_until còn hiệu lực) ->
    // Vẫn lưu tin nhắn của khách vào bot_messages để giữ trọn vẹn ngữ cảnh 2 chiều khi Bot hoạt động lại, rồi dừng (không trả lời)
    if (conv?.paused_until && new Date(conv.paused_until) > new Date()) {
      if (conv?.id && text && text.trim()) {
        try {
          await serviceClient.from('bot_messages').insert([{
            conversation_id: conv.id,
            role: 'user',
            content: text.trim()
          }]);
        } catch (saveErr) {
          console.error('Lỗi lưu tin nhắn khách khi bot đang tạm dừng:', saveErr);
        }
      }
      console.log(`Bot đang tạm dừng do nhân viên chat tay với PSID ${senderPsid} (đã lưu ngữ cảnh tin nhắn khách)`);
      return;
    }

    // 3. Cơ chế Debounce gom tin nhắn (Đợi 5 giây theo yêu cầu để gom các câu ngắn liên tiếp)
    // Lưu tin nhắn hiện tại vào hàng đợi
    const queueId = crypto.randomUUID();
    await serviceClient.from('bot_message_queue').insert([{
      id: queueId,
      sender_psid: senderPsid,
      message_text: text,
      platform: platform
    }]);

    const debounceMs = isInstagram ? 3000 : 5000;
    await sleep(debounceMs); // Instagram đợi 3 giây, Facebook đợi 5 giây để gom tin nhắn liên tiếp

    // Kiểm tra xem tin nhắn này có phải là tin nhắn cuối cùng trong chuỗi debounce không
    const { data: queuedMessages } = await serviceClient
      .from('bot_message_queue')
      .select('*')
      .eq('sender_psid', senderPsid)
      .order('created_at', { ascending: true });

    if (!queuedMessages || queuedMessages.length === 0) return;

    // Chỉ thực hiện xử lý nếu queueId này là tin nhắn cuối cùng trong danh sách
    const lastMsg = queuedMessages[queuedMessages.length - 1];
    if (lastMsg.id !== queueId) {
      // Có tin nhắn mới hơn đang đợi trong chuỗi debounce, request này kết thúc để request sau xử lý
      return;
    }

    // Gom toàn bộ nội dung trong chuỗi debounce thành 1 tin hoàn chỉnh
    const combinedText = queuedMessages.map(m => m.message_text.trim()).filter(Boolean).join('\n');

    // Xóa các tin đã gom khỏi hàng đợi
    const idsToDelete = queuedMessages.map(m => m.id);
    await serviceClient.from('bot_message_queue').delete().in('id', idsToDelete);

    if (!combinedText) return;

    // 3.5. Kiểm tra đơn đặt bàn hiện có của khách (hôm nay hoặc tương lai)
    const now = new Date();
    const vnNow = new Date(now.getTime() + (7 * 60 + now.getTimezoneOffset()) * 60 * 1000);
    const todayIso = vnNow.toISOString().split('T')[0];

    const { data: activeReservations } = await serviceClient
      .from('reservations')
      .select('*')
      .eq('psid', senderPsid)
      .gte('date', todayIso)
      .in('status', ['pending', 'confirmed', 'reschedule_proposed'])
      .order('created_at', { ascending: false })
      .limit(1);

    const activeReservation = activeReservations?.[0] || null;

    // XỬ LÝ KỊCH BẢN B: Khách đồng ý với đề xuất đổi giờ từ nhà hàng (reschedule_proposed)
    if (activeReservation && activeReservation.status === 'reschedule_proposed') {
      const isAffirmative = /^(ok|oke|okie|oki|được|đồng ý|dong y|yes|yep|cảm ơn|cam on|thanks|thank you|chuẩn|chuan|chốt|chot|dạ được|da duoc|dạ ok|da ok|ok em|ok bạn|ok nha|được em|được nha|ok anh|ok chị|nhất trí|nhat tri)[\s.!?,]*$/i.test(combinedText.trim()) ||
        /^(ok|oke|okie|được|đồng ý|yes)\b/i.test(combinedText.trim());

      if (isAffirmative) {
        console.log(`👍 Khách ${senderPsid} đồng ý đổi giờ cho đơn ${activeReservation.id}`);
        const propMatch = (activeReservation.note || '').match(/\[Đề xuất đổi:\s*([^\]]+)\]/);
        const proposedTime = propMatch ? propMatch[1].trim() : activeReservation.time;

        const cleanNote = (activeReservation.note || '').replace(/\[Đề xuất đổi:\s*[^\]]+\]/g, '').trim();
        const finalNote = `${cleanNote} [Khách đồng ý đổi sang: ${proposedTime}]`.trim();

        // Cập nhật CSDL
        await serviceClient
          .from('reservations')
          .update({
            time: proposedTime,
            status: 'confirmed',
            note: finalNote
          })
          .eq('id', activeReservation.id);

        // Gửi tin nhắn xác nhận cho khách (lưu DB trước để lọc echo Instagram)
        const confirmMsg = `Dạ, L'Entrecôte đã xác nhận lịch đặt bàn của anh/chị vào lúc ${proposedTime} ngày ${formatDateForSheet(activeReservation.date)}. Nhà hàng rất hân hạnh được phục vụ anh/chị!\n———\nL'Entrecôte has confirmed your reservation at ${proposedTime} on ${formatDateForSheet(activeReservation.date)}. We look forward to welcoming you!`;
        await serviceClient.from('bot_messages').insert([{
          conversation_id: conv.id,
          role: 'model',
          content: confirmMsg
        }]);
        await sendFacebookMessage(senderPsid, confirmMsg, pageAccessToken, platform);

        // Bắn thông báo Telegram cho nhân viên
        const botToken = process.env.FACEBOOK_TELEGRAM_BOT_TOKEN;
        if (botToken && teleChatId) {
          try {
            const teleMsg = `✅ <b>KHÁCH ĐÃ ĐỒNG Ý ĐỔI SANG ${escapeHtml(proposedTime)}</b>\n\n` +
              `👤 <b>Khách hàng:</b> ${escapeHtml(activeReservation.full_name)}\n` +
              `📞 <b>Số điện thoại:</b> ${escapeHtml(activeReservation.phone || 'N/A')}\n` +
              `📅 <b>Ngày:</b> ${formatDateForSheet(activeReservation.date)}\n` +
              `⏰ <b>Giờ mới:</b> <b>${escapeHtml(proposedTime)}</b> (Giờ cũ: ${escapeHtml(activeReservation.time)})\n` +
              `👥 <b>Số khách:</b> ${activeReservation.guests} người\n\n` +
              `📝 <i>Hệ thống đã tự động xác nhận đơn và cập nhật trên Google Sheet!</i>`;

            await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: teleChatId,
                text: teleMsg,
                parse_mode: 'HTML'
              })
            });
          } catch (teleErr) {
            console.error('Error sending Telegram reschedule confirmation:', teleErr);
          }
        }

        // Đồng bộ cập nhật lên Google Sheet
        if (sheetUrl) {
          try {
            await fetch(sheetUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                loai_xu_ly: "Reschedule",
                ngay_dat: formatDateForSheet(activeReservation.date),
                ten_khach: activeReservation.full_name,
                so_dien_thoai: activeReservation.phone,
                gio_dat_moi: proposedTime,
                gio_dat_cu: activeReservation.time,
                ghi_chu: cleanNote // Chỉ gửi ghi chú thực tế của khách (nếu có), không chèn text hệ thống
              })
            });
          } catch (sheetErr) {
            console.error('Error syncing reschedule to Google Sheets:', sheetErr);
          }
        }

        return; // Đã xử lý xong, không cần gọi Gemini AI
      }

      // Kiểm tra nếu khách TỪ CHỐI giờ đề xuất
      const isNegative = /^(thôi|thoi|không được|khong duoc|bận rồi|ban roi|muộn quá|muon qua|hủy|huy|cancel|thôi em|thoi em|để hôm khác|de hom khac|không kịp|khong kip|không tiện|khong tien|không ok|khong ok|vậy thôi|vay thoi|no|nope)\b/i.test(combinedText.trim()) ||
        /(muộn quá|không được|huỷ giúp|hủy giúp|để hôm khác|bận rồi|không đi được)/i.test(combinedText.trim());

      if (isNegative) {
        console.log(`❌ Khách ${senderPsid} từ chối đổi giờ đề xuất cho đơn ${activeReservation.id}`);
        // Cập nhật CSDL sang trạng thái cancelled
        await serviceClient
          .from('reservations')
          .update({
            status: 'cancelled',
            note: `${activeReservation.note || ''} [Khách từ chối đổi giờ: ${combinedText}]`.trim()
          })
          .eq('id', activeReservation.id);

        const cancelMsg = "Dạ vâng, L'Entrecôte rất tiếc vì khung giờ hôm nay chưa phù hợp với lịch trình của anh/chị ạ. Em xin phép huỷ yêu cầu đặt bàn này và rất hy vọng sẽ được đón tiếp anh/chị vào một dịp gần nhất nhé ạ!\n———\nWe are truly sorry that the available time today does not fit your schedule. We have cancelled this booking request and warmly look forward to serving you in the future!";
        await serviceClient.from('bot_messages').insert([{
          conversation_id: conv.id,
          role: 'model',
          content: cancelMsg
        }]);
        await sendFacebookMessage(senderPsid, cancelMsg, pageAccessToken, platform);

        // Bắn Telegram thông báo cho nhân viên
        const botToken = process.env.FACEBOOK_TELEGRAM_BOT_TOKEN;
        if (botToken && teleChatId) {
          try {
            const teleMsg = `❌ <b>KHÁCH TỪ CHỐI GIỜ ĐỀ XUẤT ➔ ĐÃ HUỶ YÊU CẦU ĐẶT BÀN</b>\n\n` +
              `👤 <b>Khách hàng:</b> ${escapeHtml(activeReservation.full_name)}\n` +
              `📞 <b>Số điện thoại:</b> ${escapeHtml(activeReservation.phone || 'N/A')}\n` +
              `📅 <b>Ngày:</b> ${formatDateForSheet(activeReservation.date)}\n` +
              `⏰ <b>Giờ cũ:</b> ${escapeHtml(activeReservation.time)}\n` +
              `💬 <b>Phản hồi của khách:</b> <i>"${escapeHtml(combinedText)}"</i>\n` +
              `🆔 <b>ID Đơn:</b> <code>${activeReservation.id}</code>\n\n` +
              `⚠️ <b>LƯU Ý NHÂN VIÊN:</b> Khách đã từ chối giờ đề xuất, hệ thống đã chuyển đơn sang trạng thái Huỷ. Vui lòng kiểm tra file Google Sheet nếu đơn này đã được xác nhận trước đó!`;

            await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: teleChatId,
                text: teleMsg,
                parse_mode: 'HTML'
              })
            });
          } catch (teleErr) {
            console.error('Error sending Telegram reschedule rejection alert:', teleErr);
          }
        }

        return; // Đã xử lý xong huỷ đơn
      }
    }

    // 4. Lấy lịch sử hội thoại gần nhất (8 tin gần nhất)
    const { data: pastMsgs } = await serviceClient
      .from('bot_messages')
      .select('role, content, created_at')
      .eq('conversation_id', conv.id)
      .order('created_at', { ascending: false })
      .limit(8);

    const history = (pastMsgs || []).reverse().map(m => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));

    // Lưu tin nhắn của khách vào bảng bot_messages
    await serviceClient.from('bot_messages').insert([{
      conversation_id: conv.id,
      role: 'user',
      content: combinedText
    }]);

    // Chuẩn bị ngữ cảnh đơn hiện có (nếu khách đã có đơn đặt bàn trước đó)
    let activeReservationContext = '';
    if (activeReservation) {
      activeReservationContext = `
# THÔNG TIN ĐƠN ĐẶT BÀN HIỆN CÓ CỦA KHÁCH:
- Khách hàng ĐÃ CÓ đơn đặt bàn trong hệ thống:
  + Mã đơn (reservation_id): "${activeReservation.id}"
  + Tên khách: "${activeReservation.full_name}"
  + Số điện thoại: "${activeReservation.phone}"
  + Ngày đặt: "${formatDateForSheet(activeReservation.date)}"
  + Giờ đặt hiện tại: "${activeReservation.time}"
  + Số khách: ${activeReservation.guests} người
  + Trạng thái đơn: "${activeReservation.status}"
- QUY TẮC BẮT BUỘC KHI XỬ LÝ:
  + Nếu khách yêu cầu đổi giờ, đổi ngày, hoặc đổi số lượng khách của đơn này (ví dụ: "cho mình đổi sang 20h", "dời lịch sang mai..."):
    * Hãy xác nhận nhẹ nhàng với khách rằng đã ghi nhận đổi giờ/ngày mới.
    * BẮT BUỘC GỌI TOOL "reschedule_booking" với reservation_id = "${activeReservation.id}", new_time, new_date (nếu có).
    * TUYỆT ĐỐI KHÔNG GỌI TOOL "confirm_booking" vì sẽ tạo ra đơn mới trùng lặp!
  + Nếu khách yêu cầu HUỶ ĐẶT BÀN (ví dụ: "cho mình huỷ bàn nhé", "hôm nay mình bận đột xuất không qua được", "huỷ lịch giúp mình"):
    * Hãy thông cảm, gửi lời xin lỗi lịch thiệp và ghi nhận huỷ lịch của khách.
    * BẮT BUỘC GỌI TOOL "cancel_booking" với reservation_id = "${activeReservation.id}".
    * TUYỆT ĐỐI KHÔNG GỌI TOOL "confirm_booking" hoặc "reschedule_booking"!
`;
    }

    // 5. Lấy thực đơn sống từ Website (cache 5 phút) & gọi Gemini AI sinh câu trả lời
    const menuContext = await getLiveMenuContext({ branch: 'branch_1' });
    console.log(`🤖 Đang gọi Gemini AI cho khách ${senderPsid}: "${combinedText}"`);
    const aiResult = await generateChatReply({ 
      history, 
      userMessage: combinedText, 
      customPrompt: botCustomPrompt,
      activeReservationContext,
      menuContext
    });

    // 6. Xử lý kết quả trả về
    if (aiResult.functionCall && aiResult.functionCall.name === 'confirm_booking') {
      const bookingArgs = aiResult.functionCall.args;
      console.log('🎉 Gemini kích hoạt chốt bàn mới:', bookingArgs);

      // Lấy tên tài khoản IG/FB (nếu có) để hiển thị rõ trên Telegram
      const profile = isInstagram ? await fetchCustomerProfile(senderPsid, pageAccessToken, platform) : null;

      // Tạo đơn và bắn sang Telegram
      await handleConfirmBooking({
        bookingData: bookingArgs,
        senderPsid: senderPsid,
        platform: platform,
        customerProfile: profile
      });

      // Tin nhắn chào kết thúc (lưu DB trước khi gửi để lọc echo Instagram)
      const closeMsg = "Dạ, nhà hàng đã ghi nhận lịch của anh/chị, sẽ có nhân viên liên hệ xác nhận chi tiết sớm ạ. Hẹn gặp anh/chị tại L'Entrecôte!\n———\nWe have received your booking request, our staff will contact you shortly to confirm details. See you at L'Entrecôte!";
      await serviceClient.from('bot_messages').insert([{
        conversation_id: conv.id,
        role: 'model',
        content: closeMsg
      }]);
      await sendFacebookMessage(senderPsid, closeMsg, pageAccessToken, platform);
    } else if (aiResult.functionCall && aiResult.functionCall.name === 'reschedule_booking') {
      const rescheduleArgs = aiResult.functionCall.args;
      console.log('🔄 Gemini kích hoạt đổi giờ đặt bàn:', rescheduleArgs);

      await handleRescheduleBooking({
        rescheduleData: rescheduleArgs,
        senderPsid: senderPsid,
        platform: platform,
        originalReservation: activeReservation
      });

      const displayTime = rescheduleArgs.new_time || activeReservation?.time || 'mới';
      const rawDate = rescheduleArgs.new_date || activeReservation?.date || '';
      const displayDate = rawDate ? formatDateForSheet(rawDate) : '';
      const displayGuests = rescheduleArgs.guest_count ? parseInt(rescheduleArgs.guest_count, 10) : null;
      const guestInfoVi = displayGuests ? ` cho ${displayGuests} khách` : '';
      const guestInfoEn = displayGuests ? ` for ${displayGuests} guests` : '';
      const dateInfoVi = displayDate ? ` ngày ${displayDate}` : '';
      const dateInfoEn = displayDate ? ` on ${displayDate}` : '';
      const closeMsg = `Dạ, em đã ghi nhận yêu cầu điều chỉnh lịch của anh/chị${guestInfoVi} vào lúc ${displayTime}${dateInfoVi} ạ. Quản lý nhà hàng sẽ liên hệ xác nhận lại sớm nhé ạ!\n———\nWe have noted your request to update your reservation${guestInfoEn} to ${displayTime}${dateInfoEn}. Our manager will confirm with you shortly!`;
      await serviceClient.from('bot_messages').insert([{
        conversation_id: conv.id,
        role: 'model',
        content: closeMsg
      }]);
      await sendFacebookMessage(senderPsid, closeMsg, pageAccessToken, platform);
    } else if (aiResult.functionCall && aiResult.functionCall.name === 'handoff_to_human') {
      const handoffReason = aiResult.functionCall.args?.reason || 'Khách có yêu cầu cần nhân viên hỗ trợ trực tiếp';
      console.log(`🙋‍♂️ Gemini kích hoạt chuyển nhân viên hỗ trợ (${platform}):`, handoffReason);

      const handoffMsg = "Dạ, em đã ghi nhận thông tin và chuyển ngay cho Quản lý nhà hàng kiểm tra, nhân viên sẽ trực tiếp phản hồi cho Anh/Chị sớm nhất nhé ạ!\n———\nThank you for letting us know. I have forwarded your request to our restaurant manager, and our staff will follow up with you directly shortly!";
      await serviceClient.from('bot_messages').insert([{
        conversation_id: conv.id,
        role: 'model',
        content: handoffMsg
      }]);
      await sendFacebookMessage(senderPsid, handoffMsg, pageAccessToken, platform);

      // Tạm dừng Bot 12 giờ để nhường nhân viên xử lý
      await handleHumanHandover(senderPsid, '', platform);

      // Bắn cảnh báo sang Group Telegram, chỉ rõ kênh FACEBOOK hoặc INSTAGRAM và tên tài khoản
      const botToken = process.env.FACEBOOK_TELEGRAM_BOT_TOKEN;
      if (botToken && teleChatId) {
        try {
          const channelBadge = isInstagram ? 'INSTAGRAM' : 'FACEBOOK';
          const profile = await fetchCustomerProfile(senderPsid, pageAccessToken, platform);
          const accountLabel = profile
            ? (profile.username
                ? (profile.name ? `${escapeHtml(profile.name)} (@${escapeHtml(profile.username)})` : `@${escapeHtml(profile.username)}`)
                : escapeHtml(profile.name))
            : null;

          let customerLabel;
          if (activeReservation?.full_name) {
            const extra = accountLabel ? ` — ${accountLabel}` : '';
            customerLabel = `${escapeHtml(activeReservation.full_name)} (${escapeHtml(activeReservation.phone || 'Chưa có SĐT')})${extra}`;
          } else if (accountLabel) {
            customerLabel = accountLabel;
          } else {
            customerLabel = `Khách ${channelBadge} (chưa có tên — xem tin mới nhất trong hộp thư)`;
          }

          const teleMsg = `🙋‍♂️ <b>CẦN NHÂN VIÊN HỖ TRỢ TRỰC TIẾP — KÊNH ${channelBadge}</b>\n\n` +
            `👤 <b>Khách hàng:</b> ${customerLabel}\n` +
            `📌 <b>Lý do:</b> ${escapeHtml(handoffReason)}\n` +
            `💬 <b>Khách vừa nhắn:</b> <i>"${escapeHtml(combinedText)}"</i>\n\n` +
            `⏸️ <i>Bot đã tự tạm dừng 12 giờ. Nhân viên vui lòng vào hộp thư <b>${channelBadge}</b> trả lời trực tiếp cho khách ạ!</i>`;

          await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: teleChatId,
              text: teleMsg,
              parse_mode: 'HTML'
            })
          });
        } catch (teleErr) {
          console.error('Error sending Telegram handoff alert:', teleErr);
        }
      }
    } else if (aiResult.functionCall && aiResult.functionCall.name === 'cancel_booking') {
      const cancelArgs = aiResult.functionCall.args;
      console.log('❌ Gemini kích hoạt huỷ đặt bàn:', cancelArgs);

      await handleCancelBooking({
        reservationId: cancelArgs.reservation_id || activeReservation?.id,
        reason: cancelArgs.reason || '',
        senderPsid: senderPsid,
        platform: platform,
        originalReservation: activeReservation
      });

      const closeMsg = "Dạ, em đã ghi nhận huỷ lịch đặt bàn của anh/chị rồi ạ. Rất tiếc vì chưa có dịp đón tiếp anh/chị hôm nay, L'Entrecôte rất hy vọng sẽ có cơ hội được đón tiếp anh/chị vào một dịp gần nhất nhé ạ!\n———\nWe have noted your reservation cancellation. We are sorry to miss you today and warmly look forward to welcoming you to L'Entrecôte in the future!";
      await serviceClient.from('bot_messages').insert([{
        conversation_id: conv.id,
        role: 'model',
        content: closeMsg
      }]);
      await sendFacebookMessage(senderPsid, closeMsg, pageAccessToken, platform);
    } else if (aiResult.text) {
      // Lưu tin nhắn bot vào DB trước khi gửi để lọc echo Instagram
      await serviceClient.from('bot_messages').insert([{
        conversation_id: conv.id,
        role: 'model',
        content: aiResult.text
      }]);
      // Gửi câu trả lời của AI cho khách
      await sendFacebookMessage(senderPsid, aiResult.text, pageAccessToken, platform);
    }
  } catch (err) {
    console.error('Lỗi trong quá trình xử lý tin nhắn bot:', err);
  }
}

/**
 * Xử lý khi nhân viên Fanpage/Instagram nhắn tin trực tiếp hoặc Bot nhường người thật
 */
async function handleHumanHandover(recipientPsid, staffMessage = '', platform = 'facebook') {
  try {
    // Tạm dừng bot trong 12 giờ cho khách hàng này
    const pauseTime = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
    const { data: upsertedConv } = await serviceClient
      .from('bot_conversations')
      .upsert({
        sender_psid: recipientPsid,
        platform: platform,
        paused_until: pauseTime,
        updated_at: new Date().toISOString()
      }, { onConflict: 'sender_psid' })
      .select('id')
      .maybeSingle();

    // Lưu tin nhắn nhân viên chat tay vào lịch sử để Bot hiểu ngữ cảnh khi bật lại
    if (staffMessage && upsertedConv?.id) {
      await serviceClient.from('bot_messages').insert([{
        conversation_id: upsertedConv.id,
        role: 'model',
        content: `[Nhân viên nhà hàng]: ${staffMessage}`
      }]);
    }

    console.log(`⏸️ Nhân viên đã chat trực tiếp (${platform}). Bot tạm dừng 12 giờ cho PSID: ${recipientPsid}`);
  } catch (err) {
    console.error('Lỗi khi set Human Handover:', err);
  }
}

/**
 * POST Handler: Nhận Webhook Events từ Facebook & Instagram
 */
export async function POST(request) {
  try {
    const body = await request.json();
    console.log('Meta Webhook POST event received:', JSON.stringify(body));

    // Lưu log sự kiện để debug
    try {
      await serviceClient.from('bot_webhook_logs').insert([{
        event_type: body.object,
        payload: body
      }]);
    } catch (logErr) {
      console.error('Lỗi lưu bot_webhook_logs:', logErr);
    }

    // 1. Kiểm tra đối tượng webhook
    if (body.object === 'page' || body.object === 'instagram') {
      const platform = body.object === 'instagram' ? 'instagram' : 'facebook';

      for (const entry of body.entry || []) {
        // Hỗ trợ cả 2 định dạng Webhook của Meta:
        // 1. Facebook Messenger / Messenger for Instagram: entry.messaging
        // 2. Instagram Graph API Webhook: entry.changes
        const events = [];
        if (Array.isArray(entry.messaging)) {
          events.push(...entry.messaging);
        }
        if (Array.isArray(entry.changes)) {
          for (const change of entry.changes) {
            if (change.value && (change.field === 'messages' || change.field === 'messaging_postbacks')) {
              events.push(change.value);
            }
          }
        }

        for (const messagingEvent of events) {
          // Bắt sự kiện nhân viên chat tay (is_echo = true)
          if (messagingEvent.message?.is_echo) {
            let isBotEcho = 
              messagingEvent.message?.metadata === 'BOT_AUTOREPLY' || 
              String(messagingEvent.message?.app_id) === '4038398959798554' ||
              String(messagingEvent.message?.app_id) === '1462148759203982';

            const recipientPsid = messagingEvent.recipient?.id;
            const echoText = (messagingEvent.message?.text || '').trim();

            // Instagram webhook không trả về metadata/app_id trong echo event -> đối chiếu với tin nhắn bot vừa gửi
            if (!isBotEcho && recipientPsid && echoText) {
              // Kiểm tra mẫu tin nhắn tự động từ Telegram (xác nhận giữ bàn / đề xuất đổi giờ)
              if (
                echoText.includes('Thông tin gửi xe/Parking Information:') ||
                echoText.includes('hệ thống sẽ tự động xác nhận giữ bàn ngay') ||
                echoText.includes('hệ thống tự động xác nhận giữ bàn ngay') ||
                echoText.includes('simply reply "OK" to confirm right away')
              ) {
                isBotEcho = true;
              } else {
                const { data: convData } = await serviceClient
                  .from('bot_conversations')
                  .select('id')
                  .eq('sender_psid', recipientPsid)
                  .maybeSingle();

                if (convData?.id) {
                  const twoMinsAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
                  const { data: recentBotMsgs } = await serviceClient
                    .from('bot_messages')
                    .select('content')
                    .eq('conversation_id', convData.id)
                    .eq('role', 'model')
                    .gte('created_at', twoMinsAgo)
                    .order('created_at', { ascending: false })
                    .limit(3);

                  if (recentBotMsgs?.some(m => {
                    const stored = (m.content || '').trim();
                    return stored === echoText || (echoText.length >= 10 && stored.includes(echoText));
                  })) {
                    isBotEcho = true;
                  }
                }
              }
            }

            if (isBotEcho) {
              console.log(`🤖 Echo từ chính Bot gửi qua API (${platform}), bỏ qua không pause.`);
              continue;
            }

            if (recipientPsid) {
              console.log(`👤 Phát hiện nhân viên chat tay trên ${platform} (app_id: ${messagingEvent.message?.app_id}). Kích hoạt tạm dừng 12 giờ cho PSID: ${recipientPsid}`);
              await handleHumanHandover(recipientPsid, echoText, platform);
            }
            continue;
          }

          // Bắt sự kiện khách hàng gửi tin nhắn văn bản hoặc bấm nút postback
          const senderPsid = messagingEvent.sender?.id;
          const text = messagingEvent.message?.text || messagingEvent.postback?.title || messagingEvent.postback?.payload;

          if (senderPsid && text) {
            // Dùng after() để Next.js giữ serverless runtime sống trong 10s gom tin nhắn
            after(async () => {
              await processIncomingMessage({ senderPsid, text, platform });
            });
          }
        }
      }

      // TRẢ VỀ 200 OK NGAY LẬP TỨC CHO META (trong vòng 0.05 giây)
      return new Response('EVENT_RECEIVED', { status: 200 });
    }

    return new Response('Not Found', { status: 404 });
  } catch (error) {
    console.error('Lỗi Meta Webhook POST:', error);
    return new Response('EVENT_RECEIVED', { status: 200 });
  }
}
