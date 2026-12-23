"""python3 test_question.py: which last lines count as the AI asking something"""
from agent_log import QUESTION

ASKS = ["Shall I go on?", "Should I proceed? (yes/no)", "ให้ทำเลยไหม", "ให้ทำเลยไหมครับ", "ให้ทำเลยไหมคะ", "**ทำต่อเลยมั้ยครับ**",
        "พร้อมหรือยังครับ", "ใช้ได้รึเปล่า", "ทำต่อไหมครับ หรืออยากแก้ตรงนี้ก่อน", "เอาแบบไหนดีครับ", "จะเริ่มข้อไหนก่อน", "จะตั้งชื่ออะไรดี",
        "ให้ทำไหม? 🙂", "要继续吗", "要继续吗？"]
TELLS = ["Done.", "เสร็จแล้วครับ", "ไม่ต้องแก้อะไรครับ", "บันทึกไว้ว่าทำยังไง", "ซื้อผ้าไหม", "See https://example.com/?q=1", "แก้ปุ่ม (ตัวใหญ่)", ""]
for t in ASKS:
    assert QUESTION.search(t), t
for t in TELLS:
    assert not QUESTION.search(t), t
print("ok")
