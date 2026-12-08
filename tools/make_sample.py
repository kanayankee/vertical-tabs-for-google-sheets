"""スクリーンショット用のダミーのスプレッドシートを作る。

使い方:
  python3 tools/make_sample.py        → dist/sample-sheets-for-screenshots.xlsx (英語)
  python3 tools/make_sample.py ja     → dist/sample-sheets-for-screenshots-ja.xlsx (日本語)
日本語版は英語版と同じ並び・同じ色・同じ数字で、文字だけを置き換える
(スクショを英語版と同じ絵で撮るため)。金額は「$」の代わりに千円単位の数字にする。

架空の会社 "Northwind Studio" の 2026 年の運用ファイル、という設定。
シートは多め (28 枚)・タブの色はグループごと・長い名前も混ぜる。
"""
import random
import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

random.seed(7)
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"
OUT = "dist/sample-sheets-for-screenshots.xlsx" if LANG == "en" else "dist/sample-sheets-for-screenshots-ja.xlsx"

BLUE, GREEN, ORANGE, PURPLE, RED, TEAL, GRAY = (
    "4285F4", "34A853", "FB8C00", "8E24AA", "EA4335", "00ACC1", "9E9E9E")

HEAD_FILL = PatternFill("solid", fgColor="E8F0FE")
HEAD_FONT = Font(bold=True, color="1F3864")
TITLE_FONT = Font(bold=True, size=14)
thin = Side(style="thin", color="DADCE0")
BORDER = Border(top=thin, bottom=thin, left=thin, right=thin)

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
PEOPLE = ["Alex Kim", "Maria Lopez", "Sam Patel", "Jordan Lee", "Priya Shah", "Chris Novak",
          "Emma Wright", "Daniel Ito", "Olivia Chen", "Noah Fischer", "Lena Park", "Ravi Mehta"]
REGIONS = ["North America", "Europe", "Japan", "Southeast Asia", "Latin America", "Oceania"]
PRODUCTS = ["Starter Plan", "Team Plan", "Business Plan", "Enterprise", "Add-on: Storage", "Add-on: Support"]


def table(ws, title, headers, rows, widths=None, money_cols=(), pct_cols=()):
    ws["A1"] = title
    ws["A1"].font = TITLE_FONT
    for c, h in enumerate(headers, 1):
        cell = ws.cell(row=3, column=c, value=h)
        cell.fill, cell.font, cell.border = HEAD_FILL, HEAD_FONT, BORDER
        cell.alignment = Alignment(horizontal="center")
    for r, row in enumerate(rows, 4):
        for c, v in enumerate(row, 1):
            cell = ws.cell(row=r, column=c, value=v)
            cell.border = BORDER
            if c in money_cols:
                cell.number_format = '"$"#,##0'
            if c in pct_cols:
                cell.number_format = "0.0%"
    for c in range(1, len(headers) + 1):
        ws.column_dimensions[get_column_letter(c)].width = (widths or {}).get(c, 16)
    ws.freeze_panes = "A4"


def monthly(ws, title, label, items, base):
    rows = []
    for it in items:
        b = base * random.uniform(0.5, 1.5)
        vals = [round(b * (1 + 0.04 * i) * random.uniform(0.85, 1.15)) for i in range(12)]
        rows.append([it, *vals, f"=SUM(B{len(rows)+4}:M{len(rows)+4})"])
    n = len(rows) + 4
    rows.append(["Total", *[f"=SUM({get_column_letter(c)}4:{get_column_letter(c)}{n-1})" for c in range(2, 15)]])
    table(ws, title, [label, *MONTHS, "Total"], rows, {1: 22}, money_cols=range(2, 15))
    for c in range(1, 15):
        ws.cell(row=n, column=c).font = Font(bold=True)


wb = Workbook()
wb.remove(wb.active)


def sheet(name, color):
    ws = wb.create_sheet(name)
    ws.sheet_properties.tabColor = color
    return ws


# ---- Overview ----
ws = sheet("Dashboard", BLUE)
table(ws, "Northwind Studio — 2026 Overview", ["Metric", "Q1", "Q2", "Q3", "Q4", "Year"],
      [["Revenue", 412000, 455000, 498000, 561000, "=SUM(B4:E4)"],
       ["Expenses", 301000, 322000, 339000, 367000, "=SUM(B5:E5)"],
       ["Profit", "=B4-B5", "=C4-C5", "=D4-D5", "=E4-E5", "=F4-F5"],
       ["New customers", 182, 205, 231, 266, "=SUM(B7:E7)"],
       ["Churn rate", 0.031, 0.028, 0.026, 0.024, "=AVERAGE(B8:E8)"]],
      {1: 20}, money_cols=(2, 3, 4, 5, 6))
for c in range(2, 7):
    ws.cell(row=7, column=c).number_format = "#,##0"
    ws.cell(row=8, column=c).number_format = "0.0%"
sheet("Read Me", BLUE)["A1"] = "This is a sample file. All names and numbers are fictional."

# ---- Sales (green) ----
monthly(sheet("Sales 2026", GREEN), "Sales by Product", "Product", PRODUCTS, 30000)
monthly(sheet("Sales by Region", GREEN), "Sales by Region", "Region", REGIONS, 40000)
ws = sheet("Pipeline", GREEN)
stages = ["Lead", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
table(ws, "Sales Pipeline", ["Deal", "Owner", "Stage", "Value", "Close date"],
      [[f"Deal #{1000+i}", random.choice(PEOPLE), random.choice(stages),
        random.randrange(5, 120) * 1000, f"2026-{random.randint(1,12):02d}-{random.randint(1,28):02d}"]
       for i in range(30)], {1: 14, 2: 16}, money_cols=(4,))
ws = sheet("Customers", GREEN)
table(ws, "Top Customers", ["Customer", "Region", "Plan", "Seats", "ARR"],
      [[f"{w} {s}", random.choice(REGIONS), random.choice(PRODUCTS[:4]),
        random.randint(5, 400), random.randrange(3, 250) * 1000]
       for w, s in zip(["Blue", "Red", "Silver", "Bright", "Green", "Swift", "North", "Clear", "Prime", "Bold"] * 3,
                       ["Labs", "Works", "Media", "Foods", "Logistics", "Health", "Retail", "Systems", "Capital", "Design"] * 3)],
      {1: 22, 2: 16, 3: 16}, money_cols=(5,))

# ---- Marketing (orange) ----
monthly(sheet("Marketing Budget", ORANGE), "Marketing Spend", "Channel",
        ["Search Ads", "Social Ads", "Events", "Content", "Partnerships", "Email"], 12000)
ws = sheet("Campaigns Q1–Q2", ORANGE)
table(ws, "Campaign Results", ["Campaign", "Channel", "Spend", "Clicks", "Signups", "CPA"],
      [[c, ch, s, s // random.randint(1, 3), s // random.randint(40, 90), f"=C{i+4}/E{i+4}"]
       for i, (c, ch, s) in enumerate([
           ("Spring Launch", "Search Ads", 18000), ("Template Week", "Social Ads", 9500),
           ("Webinar Series", "Events", 7200), ("Customer Stories", "Content", 4100),
           ("Partner Bundle", "Partnerships", 12500), ("Newsletter Revamp", "Email", 2300)])],
      {1: 20, 2: 14}, money_cols=(3, 6))
sheet("Campaigns Q3–Q4", ORANGE)
sheet("Social Calendar", ORANGE)

# ---- Product (purple) ----
ws = sheet("Roadmap", PURPLE)
table(ws, "Product Roadmap 2026", ["Feature", "Owner", "Quarter", "Status"],
      [["Offline mode", "Daniel Ito", "Q1", "Done"], ["Shared templates", "Lena Park", "Q1", "Done"],
       ["Mobile editor", "Sam Patel", "Q2", "In progress"], ["Audit log", "Ravi Mehta", "Q2", "In progress"],
       ["AI summaries", "Olivia Chen", "Q3", "Planned"], ["SSO for Team plan", "Noah Fischer", "Q3", "Planned"],
       ["Public API v2", "Jordan Lee", "Q4", "Planned"]], {1: 22, 2: 16})
sheet("Feature Requests", PURPLE)
sheet("Bug Tracker", PURPLE)
sheet("Release Notes", PURPLE)

# ---- Team / HR (teal) ----
ws = sheet("Team Directory", TEAL)
table(ws, "Team Directory", ["Name", "Role", "Team", "Location", "Start date"],
      [[p, r, t, l, f"20{random.randint(19,25)}-{random.randint(1,12):02d}-01"] for p, r, t, l in zip(
          PEOPLE,
          ["CEO", "Head of Sales", "Account Exec", "Designer", "Engineer", "Engineer",
           "Marketing Lead", "Engineer", "Product Manager", "Support Lead", "Engineer", "Finance"],
          ["Exec", "Sales", "Sales", "Product", "Eng", "Eng", "Marketing", "Eng", "Product", "Support", "Eng", "Finance"],
          ["Seattle", "Austin", "London", "Berlin", "Tokyo", "Toronto", "New York", "Osaka", "Singapore", "Dublin", "Seoul", "Sydney"])],
      {1: 16, 2: 18})
sheet("Hiring Plan", TEAL)
sheet("PTO Schedule", TEAL)
sheet("Onboarding Checklist", TEAL)

# ---- Finance (red) ----
monthly(sheet("Expenses", RED), "Operating Expenses", "Category",
        ["Salaries", "Cloud hosting", "Software", "Office", "Travel", "Legal & accounting"], 25000)
sheet("Cash Flow", RED)
sheet("Invoices", RED)
sheet("Forecast 2027 (Draft)", RED)

# ---- No color: archive / misc (long names to show ellipsis) ----
sheet("Archive 2025 - Sales by Region", None)
sheet("Archive — 2024", None)
sheet("Scratch", None)
sheet("Lookup Tables", GRAY)

JA = {
    # シート名
    "Dashboard": "ダッシュボード", "Read Me": "はじめに", "Sales 2026": "売上 2026",
    "Sales by Region": "地域別売上", "Pipeline": "商談パイプライン", "Customers": "顧客一覧",
    "Marketing Budget": "マーケティング予算", "Campaigns Q1–Q2": "キャンペーン Q1–Q2",
    "Campaigns Q3–Q4": "キャンペーン Q3–Q4", "Social Calendar": "SNS カレンダー",
    "Roadmap": "ロードマップ", "Feature Requests": "機能リクエスト", "Bug Tracker": "不具合管理",
    "Release Notes": "リリースノート", "Team Directory": "メンバー名簿", "Hiring Plan": "採用計画",
    "PTO Schedule": "休暇予定", "Onboarding Checklist": "入社手続きチェックリスト",
    "Expenses": "経費", "Cash Flow": "キャッシュフロー", "Invoices": "請求書",
    "Forecast 2027 (Draft)": "2027 年見通し (案)",
    "Archive 2025 - Sales by Region": "アーカイブ 2025 - 地域別売上",
    "Archive — 2024": "アーカイブ — 2024", "Scratch": "メモ", "Lookup Tables": "参照テーブル",
    # 見出し・表の文字
    "Northwind Studio — 2026 Overview": "ノースウィンド・スタジオ — 2026 年 概要",
    "Metric": "指標", "Year": "通年", "Revenue": "売上", "Expenses ": "費用", "Profit": "利益",
    "New customers": "新規顧客数", "Churn rate": "解約率",
    "This is a sample file. All names and numbers are fictional.": "これはサンプルファイルです。名前や数字はすべて架空のものです。",
    "Sales by Product": "製品別売上", "Product": "製品", "Total": "合計", "Region": "地域",
    "Sales Pipeline": "商談パイプライン", "Deal": "商談", "Owner": "担当", "Stage": "段階",
    "Value": "金額", "Close date": "成約予定日",
    "Top Customers": "主要顧客", "Customer": "顧客", "Plan": "プラン", "Seats": "席数", "ARR": "年間売上",
    "Marketing Spend": "マーケティング費用", "Channel": "チャネル",
    "Campaign Results": "キャンペーン結果", "Campaign": "キャンペーン", "Spend": "費用",
    "Clicks": "クリック", "Signups": "登録数", "CPA": "獲得単価",
    "Product Roadmap 2026": "プロダクトロードマップ 2026", "Feature": "機能", "Quarter": "四半期", "Status": "状況",
    "Name": "名前", "Role": "役職", "Team": "チーム", "Location": "拠点", "Start date": "入社日",
    "Operating Expenses": "営業費用", "Category": "区分",
    # 中身
    "North America": "北米", "Europe": "欧州", "Japan": "日本", "Southeast Asia": "東南アジア",
    "Latin America": "中南米", "Oceania": "オセアニア",
    "Starter Plan": "スタータープラン", "Team Plan": "チームプラン", "Business Plan": "ビジネスプラン",
    "Enterprise": "エンタープライズ", "Add-on: Storage": "追加: ストレージ", "Add-on: Support": "追加: サポート",
    "Lead": "見込み", "Qualified": "有望", "Proposal": "提案中", "Negotiation": "交渉中", "Won": "受注", "Lost": "失注",
    "Search Ads": "検索広告", "Social Ads": "SNS 広告", "Events": "イベント", "Content": "コンテンツ",
    "Partnerships": "提携", "Email": "メール",
    "Spring Launch": "春の新機能発表", "Template Week": "テンプレート週間", "Webinar Series": "ウェビナー連載",
    "Customer Stories": "導入事例", "Partner Bundle": "パートナー割", "Newsletter Revamp": "メルマガ刷新",
    "Offline mode": "オフラインモード", "Shared templates": "共有テンプレート", "Mobile editor": "スマホ編集",
    "Audit log": "監査ログ", "AI summaries": "AI 要約", "SSO for Team plan": "チームプランの SSO",
    "Public API v2": "公開 API v2", "Done": "完了", "In progress": "進行中", "Planned": "予定",
    "CEO": "代表", "Head of Sales": "営業部長", "Account Exec": "営業", "Designer": "デザイナー",
    "Engineer": "エンジニア", "Marketing Lead": "マーケ責任者", "Product Manager": "PM",
    "Support Lead": "サポート責任者", "Finance": "経理", "Exec": "経営", "Sales": "営業",
    "Product": "製品", "Eng": "開発", "Marketing": "マーケ", "Support": "サポート",
    "Seattle": "札幌", "Austin": "仙台", "London": "東京", "Berlin": "横浜", "Tokyo": "名古屋",
    "Toronto": "京都", "New York": "大阪", "Osaka": "神戸", "Singapore": "広島", "Dublin": "福岡",
    "Seoul": "那覇", "Sydney": "金沢",
    "Salaries": "人件費", "Cloud hosting": "クラウド費用", "Software": "ソフトウェア", "Office": "オフィス",
    "Travel": "出張", "Legal & accounting": "法務・会計",
    "Alex Kim": "佐藤 健", "Maria Lopez": "鈴木 美咲", "Sam Patel": "高橋 翔", "Jordan Lee": "田中 葵",
    "Priya Shah": "伊藤 由衣", "Chris Novak": "渡辺 大輔", "Emma Wright": "山本 結衣", "Daniel Ito": "中村 拓海",
    "Olivia Chen": "小林 さくら", "Noah Fischer": "加藤 蓮", "Lena Park": "吉田 陽菜", "Ravi Mehta": "山田 悠斗",
}
JA_WORDS = {
    "Blue": "ブルー", "Red": "レッド", "Silver": "シルバー", "Bright": "ブライト", "Green": "グリーン",
    "Swift": "スウィフト", "North": "ノース", "Clear": "クリア", "Prime": "プライム", "Bold": "ボールド",
    "Labs": "ラボ", "Works": "工房", "Media": "メディア", "Foods": "フーズ", "Logistics": "物流",
    "Health": "ヘルス", "Retail": "リテール", "Systems": "システムズ", "Capital": "キャピタル", "Design": "デザイン",
}


def to_japanese(wb):
    """英語版のブックを、並び・色・数字はそのままに日本語へ置き換える"""
    for ws in wb.worksheets:
        ws.title = JA.get(ws.title, ws.title)
        for row in ws.iter_rows():
            for cell in row:
                v = cell.value
                if isinstance(v, str) and not v.startswith("="):
                    if v in JA:
                        cell.value = JA[v]
                    elif v.startswith("Deal #"):
                        cell.value = "商談 #" + v[6:]
                    elif v in MONTHS:
                        cell.value = f"{MONTHS.index(v) + 1}月"
                    elif v in ("Q1", "Q2", "Q3", "Q4"):
                        pass
                    elif " " in v and all(w in JA_WORDS for w in v.split(" ")):
                        cell.value = "".join(JA_WORDS[w] for w in v.split(" "))
                if cell.number_format == '"$"#,##0':
                    cell.number_format = "#,##0"  # 千円単位の数字として見せる
    # 金額の表には単位を書く
    for ws in wb.worksheets:
        if ws["A1"].value and ws.max_row > 3 and any(
                c.number_format == "#,##0" for r in ws.iter_rows(min_row=4, max_row=4) for c in r):
            ws["A2"] = "(単位: 千円)"
            ws["A2"].font = Font(size=9, color="5F6368")


# tabColor=None means no color
for ws in wb.worksheets:
    if ws.sheet_properties.tabColor is not None and ws.sheet_properties.tabColor.rgb in (None, "00000000"):
        ws.sheet_properties.tabColor = None
if LANG == "ja":
    to_japanese(wb)
wb.save(OUT)
print(OUT, len(wb.worksheets), "sheets")
