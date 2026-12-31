import Foundation
import FoundationModels

@main struct Model {
    static func main() async throws {
        let prompt = try String(contentsOfFile: "prompts/inventory.txt", encoding: .utf8)
        let code = String(decoding: FileHandle.standardInput.readDataToEndOfFile(), as: UTF8.self)
        let item = DynamicGenerationSchema(name: "Package", properties:
            ["name", "version", "evidence", "uncertainty"].map {
                .init(name: $0, schema: .init(type: String.self))
            })
        let root = DynamicGenerationSchema(name: "Inventory", properties: [
            .init(name: "packages", schema: .init(arrayOf: item, maximumElements: 4))
        ])
        let schema = try GenerationSchema(root: root, dependencies: [])
        let session = LanguageModelSession(instructions: prompt)
        do {
            let response = try await session.respond(to: code, schema: schema,
                options: GenerationOptions(samplingMode: .greedy, maximumResponseTokens: 512))
            print(response.content.jsonString)
        } catch {
            FileHandle.standardError.write(Data(String(describing: error).utf8))
            exit(1)
        }
    }
}
