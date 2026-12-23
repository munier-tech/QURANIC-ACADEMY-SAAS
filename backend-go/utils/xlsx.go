package utils

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"regexp"
	"strconv"
	"strings"

	"github.com/tealeg/xlsx"
)

// XLSXStudentRow is the normalized row we extract from an uploaded .xlsx
// for student bulk-create (legacy /api/students/create-multiple with file).
// Column headers accepted (English or Somali, case/space-insensitive):
//   Student Name / Magaca / Fullname
//   Age / Da'da
//   Gender / Jinsiga
//   Mother Number / Hooyo
//   Father Number / Aabo
//   Fee Total (optional)
//   Fee Paid (optional)
type XLSXStudentRow struct {
	FullName     string
	Age          *int
	Gender       string
	MotherNumber string
	FatherNumber string
	FeeTotal     float64
	FeePaid      float64
}

// XLSXImportRow is a detailed per-row result from parsing an uploaded
// student import file. RowNumber is 1-based counting from the first
// data row (after the header).
type XLSXImportRow struct {
	RowNumber     int
	FullName      string
	Gender        string
	Age           *int
	ClassRef      string // class ID or name as written in the file
	EducationLevel string
	FeeType       string // "monthly" or "no_fee"
	MonthlyFee    *float64
	GuardianName  string
	GuardianType  string
	GuardianPhone string
	MotherPhone   string
	FatherPhone   string
	Errors        []string
}

// XLSXImportResult is the outcome of parsing + validating an upload.
type XLSXImportResult struct {
	Total    int
	Valid    []XLSXImportRow
	Invalid  []XLSXImportRow
	Counts   map[string]int
}

// ParseStudentXLSX reads an xlsx file from a reader and returns one
// XLSXStudentRow per data row in the first sheet. The header row is
// matched by flexible name patterns so the same template works for
// Somali and English column titles. Empty name rows are skipped.
func ParseStudentXLSX(r io.Reader) ([]XLSXStudentRow, error) {
	data, err := io.ReadAll(r)
	if err != nil {
		return nil, err
	}
	wb, err := xlsx.OpenBinary(data)
	if err != nil {
		return nil, fmt.Errorf("invalid xlsx: %w", err)
	}
	if len(wb.Sheets) == 0 {
		return nil, fmt.Errorf("xlsx has no sheets")
	}
	sheet := wb.Sheets[0]
	if len(sheet.Rows) < 2 {
		return nil, nil // only header, no data
	}

	// Normalize header cells to find column indices.
	headers := sheet.Rows[0].Cells
	colIdx := map[string]int{}
	for i, cell := range headers {
		key := normalizeHeader(cell.String())
		colIdx[key] = i
	}

	findIdx := func(keys ...string) int {
		for _, k := range keys {
			if idx, ok := colIdx[k]; ok {
				return idx
			}
		}
		return -1
	}

	idxName     := findIdx("studentname", "magaca", "fullname")
	idxAge      := findIdx("age", "dada")
	idxGender   := findIdx("gender", "jinsiga")
	idxMother   := findIdx("mothernumber", "hooyo")
	idxFather   := findIdx("fathernumber", "aabo")
	idxFeeTotal := findIdx("feetotal", "total")
	idxFeePaid  := findIdx("feepaid", "paid")

	var out []XLSXStudentRow
	for rowNum := 1; rowNum < len(sheet.Rows); rowNum++ {
		row := sheet.Rows[rowNum]
		if len(row.Cells) == 0 {
			continue
		}
		name := strings.TrimSpace(getCell(row, idxName))
		if name == "" {
			continue // skip empty-name rows
		}
		rec := XLSXStudentRow{
			FullName:     name,
			Gender:       strings.ToLower(strings.TrimSpace(getCell(row, idxGender))),
			MotherNumber: strings.TrimSpace(getCell(row, idxMother)),
			FatherNumber: strings.TrimSpace(getCell(row, idxFather)),
		}
		if idxAge >= 0 {
			if a := parseInt(getCell(row, idxAge)); a != nil {
				rec.Age = a
			}
		}
		if idxFeeTotal >= 0 {
			rec.FeeTotal = parseFloat(getCell(row, idxFeeTotal))
		}
		if idxFeePaid >= 0 {
			rec.FeePaid = parseFloat(getCell(row, idxFeePaid))
		}
		// Default gender
		if rec.Gender != "female" && rec.Gender != "f" {
			rec.Gender = "male"
		}
		out = append(out, rec)
	}
	return out, nil
}

// ParseStudentXLSXDetailed parses an uploaded .xlsx and returns per-row
// results with row numbers and validation errors. The header row is
// matched flexibly (English or Somali titles, case/space-insensitive).
// Returns valid rows (no errors) and invalid rows (with error messages).
func ParseStudentXLSXDetailed(r io.Reader) (*XLSXImportResult, error) {
	data, err := io.ReadAll(r)
	if err != nil {
		return nil, err
	}
	wb, err := xlsx.OpenBinary(data)
	if err != nil {
		return nil, fmt.Errorf("invalid xlsx: %w", err)
	}
	if len(wb.Sheets) == 0 {
		return nil, fmt.Errorf("xlsx has no sheets")
	}
	sheet := wb.Sheets[0]
	if len(sheet.Rows) < 2 {
		return &XLSXImportResult{
			Total:   0,
			Valid:   nil,
			Invalid: nil,
			Counts:  map[string]int{"total": 0, "valid": 0, "invalid": 0},
		}, nil
	}

	// Normalize header cells to find column indices.
	headers := sheet.Rows[0].Cells
	colIdx := map[string]int{}
	for i, cell := range headers {
		key := normalizeHeader(cell.String())
		if _, exists := colIdx[key]; !exists {
			colIdx[key] = i
		}
	}

	findIdx := func(keys ...string) int {
		for _, k := range keys {
			if idx, ok := colIdx[k]; ok {
				return idx
			}
		}
		return -1
	}

	idxName          := findIdx("magacadhan", "fullname", "studentname", "magaca", "name")
	idxGender        := findIdx("jinsiga", "gender")
	idxAge           := findIdx("dada", "age")
	idxClassRef      := findIdx("fasalka", "class", "classname", "classid", "classidnumber")
	idxEducationLevel := findIdx("heerkawaxbarashada", "educationlevel", "educationcategory", "level")
	idxFeeType       := findIdx("qaabkakhidmadda", "feetype", "feetypecategory", "feetype")
	idxMonthlyFee    := findIdx("qadarkhidmadabishii", "monthlyfeeamount", "monthlyfee", "feeamount", "amount")
	idxGuardianName  := findIdx("magacawaalidkamasuulka", "guardianname", "guardian", "waalid")
	idxGuardianType  := findIdx("xiriirka", "guardiantype", "relationship", "typeofguardian")
	idxGuardianPhone := findIdx("telefoonkamasuulka", "guardianphone", "guardiantelephone", "guardiancontact")
	idxMotherPhone   := findIdx("lambarkahooyo", "motherphone", "mothernumber", "hooyo")
	idxFatherPhone   := findIdx("lambarkaabo", "fatherphone", "fathernumber", "aabo")

	result := &XLSXImportResult{
		Valid:   []XLSXImportRow{},
		Invalid: []XLSXImportRow{},
		Counts:  map[string]int{"total": 0, "valid": 0, "invalid": 0},
	}

	for rowNum := 1; rowNum < len(sheet.Rows); rowNum++ {
		row := sheet.Rows[rowNum]
		if len(row.Cells) == 0 {
			continue
		}

		rec := XLSXImportRow{
			RowNumber:       rowNum,
			FullName:        strings.TrimSpace(getCell(row, idxName)),
			Gender:          strings.ToLower(strings.TrimSpace(getCell(row, idxGender))),
			Age:             nil,
			ClassRef:        strings.TrimSpace(getCell(row, idxClassRef)),
			EducationLevel:  strings.TrimSpace(getCell(row, idxEducationLevel)),
			FeeType:         strings.ToLower(strings.TrimSpace(getCell(row, idxFeeType))),
			MonthlyFee:      nil,
			GuardianName:    strings.TrimSpace(getCell(row, idxGuardianName)),
			GuardianType:    strings.ToLower(strings.TrimSpace(getCell(row, idxGuardianType))),
			GuardianPhone:   strings.TrimSpace(getCell(row, idxGuardianPhone)),
			MotherPhone:     strings.TrimSpace(getCell(row, idxMotherPhone)),
			FatherPhone:     strings.TrimSpace(getCell(row, idxFatherPhone)),
			Errors:          []string{},
		}

		// Age
		if idxAge >= 0 {
			if a := parseInt(getCell(row, idxAge)); a != nil {
				rec.Age = a
			}
		}

		// Monthly fee
		if idxMonthlyFee >= 0 {
			v := strings.TrimSpace(getCell(row, idxMonthlyFee))
			if v != "" {
				if f := parseFloat(v); f > 0 {
					rec.MonthlyFee = &f
				}
			}
		}

		result.Total++

		// ---- Validation ----
		if rec.FullName == "" {
			rec.Errors = append(rec.Errors, "Missing student name (Magaca Dhan is required).")
		}
		if rec.Gender != "male" && rec.Gender != "female" && rec.Gender != "m" && rec.Gender != "f" {
			rec.Errors = append(rec.Errors, "Invalid gender. Allowed: male (Wiil) or female (Gabar).")
		} else if rec.Gender == "m" {
			rec.Gender = "male"
		} else if rec.Gender == "f" {
			rec.Gender = "female"
		}
		if rec.ClassRef == "" {
			rec.Errors = append(rec.Errors, "Missing class (Fasalka is required).")
		}
		if rec.FeeType != "monthly" && rec.FeeType != "no_fee" && rec.FeeType != "khidmadbabishii" && rec.FeeType != "kadhaaf" {
			rec.Errors = append(rec.Errors, "Invalid fee type. Allowed: monthly (Khidmadda Bishii) or no_fee (Ka Dhaaf / No Fee).")
		} else if rec.FeeType == "khidmadbabishii" {
			rec.FeeType = "monthly"
		} else if rec.FeeType == "kadhaaf" {
			rec.FeeType = "no_fee"
		}
		if rec.FeeType == "monthly" {
			if rec.MonthlyFee == nil || *rec.MonthlyFee <= 0 {
				rec.Errors = append(rec.Errors, "Missing monthly fee amount (Qadarka Khidmadda Bishii is required when fee type is monthly).")
			}
		}
		if rec.GuardianName == "" {
			rec.Errors = append(rec.Errors, "Missing guardian name (Magaca Waalidka / Mas'uulka is required).")
		}
		if rec.GuardianType != "father" && rec.GuardianType != "mother" && rec.GuardianType != "guardian" && rec.GuardianType != "aabe" && rec.GuardianType != "hooyo" && rec.GuardianType != "masuul" {
			rec.Errors = append(rec.Errors, "Invalid relationship. Allowed: father (Aabe), mother (Hooyo), or guardian (Mas'uul Kale).")
		} else if rec.GuardianType == "aabe" {
			rec.GuardianType = "father"
		} else if rec.GuardianType == "hooyo" {
			rec.GuardianType = "mother"
		} else if rec.GuardianType == "masuul" {
			rec.GuardianType = "guardian"
		}
		if rec.GuardianPhone == "" {
			rec.Errors = append(rec.Errors, "Missing guardian phone (Telefoonka Mas'uulka is required).")
		}

		if len(rec.Errors) > 0 {
			result.Invalid = append(result.Invalid, rec)
			result.Counts["invalid"]++
		} else {
			result.Valid = append(result.Valid, rec)
			result.Counts["valid"]++
		}
	}

	return result, nil
}

func getCell(row *xlsx.Row, idx int) string {
	if idx < 0 || idx >= len(row.Cells) {
		return ""
	}
	return row.Cells[idx].String()
}

var nonAlpha = regexp.MustCompile(`[^a-z]+`)

func normalizeHeader(s string) string {
	return nonAlpha.ReplaceAllString(strings.ToLower(strings.TrimSpace(s)), "")
}

func parseInt(s string) *int {
	s = strings.TrimSpace(s)
	if s == "" {
		return nil
	}
	v, err := strconv.Atoi(s)
	if err != nil {
		return nil
	}
	return &v
}

func parseFloat(s string) float64 {
	s = strings.TrimSpace(s)
	if s == "" {
		return 0
	}
	v, err := strconv.ParseFloat(s, 64)
	if err != nil {
		return 0
	}
	return v
}

// XLSXStudentRowToJSON marshals a slice to JSON for transport (used by
// the migration tool when exporting Mongo → JSON snapshot).
func XLSXStudentRowToJSON(rows []XLSXStudentRow) (string, error) {
	b, err := json.Marshal(rows)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

// GenerateStudentTemplateXLSX builds a two-sheet .xlsx template:
// Sheet 1: "Template" with all required columns and 2 example rows.
// Sheet 2: "Tilmaamaha" with Somali instructions.
func GenerateStudentTemplateXLSX() ([]byte, error) {
	file := xlsx.NewFile()
	sheet, err := file.AddSheet("Template")
	if err != nil {
		return nil, err
	}

	headers := []struct {
		name  string
		width float64
	}{
		{"Magaca Dhan", 24},
		{"Jinsiga", 14},
		{"Da'da", 8},
		{"Fasalka", 20},
		{"Heerka Waxbarashada", 18},
		{"Qaabka Khidmadda", 18},
		{"Qadarka Khidmadda Bishii (USD)", 22},
		{"Magaca Waalidka / Mas'uulka", 24},
		{"Xiriirka", 14},
		{"Telefoonka Mas'uulka", 20},
		{"Lambarka Hooyo", 18},
		{"Lambarka Aabo", 18},
	}

	hRow := sheet.AddRow()
	for _, h := range headers {
		c := hRow.AddCell()
		c.SetValue(h)
		c.SetStyle(&xlsx.Style{Font: xlsx.Font{Bold: true, Size: 11, Color: "006644"}})
	}
	for i, h := range headers {
		sheet.SetColWidth(i, i, h.width)
	}

	// Example row 1: monthly fee student
	r1 := sheet.AddRow()
	r1.SetHeight(20)
	r1.AddCell().SetValue("Maxamed Cali Jaamac")
	r1.AddCell().SetValue("male")
	r1.AddCell().SetValue("10")
	r1.AddCell().SetValue("1") // class ID example
	r1.AddCell().SetValue("QURAN")
	r1.AddCell().SetValue("monthly")
	r1.AddCell().SetValue("12.00")
	r1.AddCell().SetValue("Cali Jaamac")
	r1.AddCell().SetValue("father")
	r1.AddCell().SetValue("+252612345678")
	r1.AddCell().SetValue("+252618765432")
	r1.AddCell().SetValue("+252611122334")

	// Example row 2: no fee student
	r2 := sheet.AddRow()
	r2.SetHeight(20)
	r2.AddCell().SetValue("Fadumo Maxamed Nuur")
	r2.AddCell().SetValue("female")
	r2.AddCell().SetValue("9")
	r2.AddCell().SetValue("2") // class ID example
	r2.AddCell().SetValue("HIGAAD")
	r2.AddCell().SetValue("no_fee")
	r2.AddCell().SetValue("")
	r2.AddCell().SetValue("Maxamed Nuur")
	r2.AddCell().SetValue("mother")
	r2.AddCell().SetValue("+252619988776")
	r2.AddCell().SetValue("")
	r2.AddCell().SetValue("+252615544332")

	// Sheet 2: Tilmaamaha (Instructions)
	instr, err := file.AddSheet("Tilmaamaha")
	if err != nil {
		return nil, err
	}
	instr.SetColWidth(0, 0, 3)

	instructions := [][]string{
		{"TILMAAMAHAA: Fadlan akhri karo halkan qoraalka"},
		{""},
		{"1. Waxyaabaha Lasoo Dhaafay (Required):", ""},
		{"   - Magaca Dhan (Full Name)", "Magaca dhameystiranka ardayga."},
	{"   - Jinsiga (Gender)", "male (Wiil) ama female (Gabar)."},
	{"   - Fasalka (Class)", "Class ID (halkan: 1, 2) ama magaca fasalka ku guulaysay ee dugsigaada. Fasalka ay dugsigaada ku jiraaystahay."},
	{"   - Qaabka Khidmadda (Fee Type)", "monthly (Khidmadda Bishii) ama no_fee (Ka Dhaaf / No Fee)."},{"   - Magaca Waalidka / Mas'uulka (Guardian Name)", "Magaca waalidka ama mas'uulka ardayga."},
		{"   - Xiriirka (Relationship)", "father (Aabe), mother (Hooyo), ama guardian (Mas'uul Kale)."},{"   - Telefoonka Mas'uulka (Guardian Phone)", "Telefoonka waalidka/mas'uulka (mislahaa: +252612345678)."},
		{""},
		{"2. Waxyaabaha Ikhtiyaariya (Optional):", ""},
		{"   - Da'da (Age)", "Da'da ardayga (adig guji karo)."},{"   - Heerka Waxbarashada (Education Level)", "QURAN ama HIGAAD (adig guji karo)."},
		{"   - Qadarka Khidmadda Bishii (USD)", "Lacagta bishii (mislahaa: 12.00). Ka dugaysii hadii fee type no_fee ayaa."},{"   - Lambarka Hooyo (Mother's Phone)", "Telefoonka hooyo (adig guji karo)."},{"   - Lambarka Aabo (Father's Phone)", "Telefoonka aabe (adig guji karo)."},
		{""},
		{"3. Khidmadda Bishii vs Ka Dhaaf / No Fee:", ""},
		{"   - monthly: Gel qadarka lacagta bishii (Qadarka Khidmadda Bishii). Wajabi ah."},{"   - no_fee: Ka raaci lahaa Qadarka Khidmadda Bishii. Wajabinimo ma jiro."},
		{""},
		{"4. Fasalka: Sheego class ID (1, 2, ...) ama magaca fasalka ee dugsigaada aad u diray. Ma ogolaan magaca fasalka lama dugsigadan."},
		{"5. Marka hore waxaad qaataan: fila xogta Excel-ka, ka dib soo rara, arag qeybaha ilaalinaya ah iyo fashilka ah, dib ka abuur."},
		{""},
		{"6. Haddu uu faylku sameeyo qalad, ma danbeynin. Qoraalo fashilka ah way mar karta ahayn marka loo import garaya."},
	}

	for _, line := range instructions {
		row := instr.AddRow()
		c1 := row.AddCell()
		c1.SetValue(line[0])
		if len(line) > 1 && line[1] != "" {
			c2 := row.AddCell()
			c2.SetValue(line[1])
		}
	}

	var buf bytes.Buffer
	if err := file.Write(&buf); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}
